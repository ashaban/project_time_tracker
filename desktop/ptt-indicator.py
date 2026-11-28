#!/usr/bin/env python3
"""Project Time Tracker - Ubuntu top-bar indicator.

Shows the live elapsed time of the timers running in the web app, e.g.
"01:23:45 · CHW Digital…  +1", with a menu listing every active timer.

Timers can be paused and resumed from the indicator (middle-click toggles the
main one); starting and finishing them happens in the web app. The indicator
polls the server for the session list and counts the seconds locally, so the
clock stays smooth between polls. Pause/resume run on the server in one
locked step, and the web app picks the change up within ~10 seconds.

Settings:  ~/.config/ptt-indicator/config.json  {"server": "https://..."}
Login:     a session cookie in ~/.config/ptt-indicator/session (mode 600).
           Your password is never stored.
"""

import json
import os
import sys
import threading
import time
import urllib.error
import urllib.request
import webbrowser
from datetime import datetime, timezone

import gi

gi.require_version('Gtk', '3.0')
gi.require_version('AppIndicator3', '0.1')
from gi.repository import AppIndicator3, Gio, GLib, Gtk  # noqa: E402

APP_ID = 'ptt-indicator'
DEFAULT_SERVER = 'https://ptt.allyshaban.com'
POLL_ACTIVE = 15           # seconds between polls while a timer exists
POLL_IDLE = 60             # ... and while there is nothing to track
PROJECTS_EVERY = 20        # re-read project names every N polls
NAME_CHARS = 22            # project name length shown in the top bar

HERE = os.path.dirname(os.path.realpath(__file__))
ICON_DIR = os.path.join(HERE, 'icons')
CONF_DIR = os.path.join(GLib.get_user_config_dir(), APP_ID)
CONF_FILE = os.path.join(CONF_DIR, 'config.json')
COOKIE_FILE = os.path.join(CONF_DIR, 'session')


# ---------------------------------------------------------------- storage

def load_config():
    try:
        with open(CONF_FILE) as f:
            conf = json.load(f)
    except (OSError, ValueError):
        conf = {}
    conf.setdefault('server', DEFAULT_SERVER)
    conf['server'] = conf['server'].rstrip('/')
    return conf


def save_config(conf):
    os.makedirs(CONF_DIR, mode=0o700, exist_ok=True)
    with open(CONF_FILE, 'w') as f:
        json.dump(conf, f, indent=2)


def read_cookie():
    try:
        with open(COOKIE_FILE) as f:
            return f.read().strip() or None
    except OSError:
        return None


def write_cookie(value):
    os.makedirs(CONF_DIR, mode=0o700, exist_ok=True)
    if value is None:
        try:
            os.remove(COOKIE_FILE)
        except OSError:
            pass
        return
    fd = os.open(COOKIE_FILE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w') as f:
        f.write(value)


# ---------------------------------------------------------------- server

class NotSignedIn(Exception):
    pass


class Api:
    def __init__(self, server):
        self.server = server
        self.cookie = read_cookie()

    def _request(self, method, path, body=None):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(self.server + '/api' + path, data=data, method=method)
        req.add_header('Accept', 'application/json')
        req.add_header('User-Agent', 'ptt-indicator')
        if data is not None:
            req.add_header('Content-Type', 'application/json')
        if self.cookie:
            req.add_header('Cookie', 'ptt_session=' + self.cookie)
        try:
            return urllib.request.urlopen(req, timeout=10)
        except urllib.error.HTTPError as err:
            if err.code == 401:
                raise NotSignedIn() from err
            raise

    def login(self, username, password):
        try:
            res = self._request('POST', '/auth/login', {'username': username, 'password': password})
        except NotSignedIn:
            raise ValueError('Wrong username or password')
        except urllib.error.HTTPError as err:
            try:
                msg = json.load(err).get('error')
            except ValueError:
                msg = None
            raise ValueError(msg or 'Sign-in failed (HTTP %s)' % err.code)
        for header in res.headers.get_all('Set-Cookie') or []:
            first = header.split(';', 1)[0]
            if first.startswith('ptt_session='):
                self.cookie = first.split('=', 1)[1]
                write_cookie(self.cookie)
                return json.load(res).get('username', username)
        raise ValueError('The server did not return a session')

    def logout(self):
        try:
            self._request('POST', '/auth/logout')
        except Exception:
            pass
        self.cookie = None
        write_cookie(None)

    def sessions(self):
        if not self.cookie:
            raise NotSignedIn()
        return json.load(self._request('GET', '/getProgress'))

    def projects(self):
        return {p['_id']: p['name'] for p in json.load(self._request('GET', '/getProjects'))}

    def set_running(self, project, running):
        """Pause or resume on the server; returns the updated session."""
        path = '/resumeSession' if running else '/pauseSession'
        try:
            return json.load(self._request('POST', path, {'project': project}))
        except urllib.error.HTTPError as err:
            if err.code == 404:
                raise LookupError('This timer was finished elsewhere') from err
            raise


# ---------------------------------------------------------------- time maths

def parse_ts(value):
    if not value:
        return None
    try:
        return datetime.fromisoformat(str(value).replace('Z', '+00:00')).timestamp()
    except ValueError:
        return None


def elapsed_seconds(s, now):
    """Same rule as the web app: (now or pause instant) - start - paused time."""
    began = parse_ts(s.get('timeBegan'))
    if began is None:
        return 0
    stopped_ms = float(s.get('stoppedDuration') or 0)
    ref = now if s.get('running') else (parse_ts(s.get('timeStopped')) or now)
    return max(0, ref - began - stopped_ms / 1000)


def hms(seconds):
    seconds = int(seconds)
    return '%02d:%02d:%02d' % (seconds // 3600, seconds % 3600 // 60, seconds % 60)


def short(name, n=NAME_CHARS):
    return name if len(name) <= n else name[:n - 1].rstrip() + '…'


# ---------------------------------------------------------------- indicator

class Indicator:
    def __init__(self):
        self.conf = load_config()
        self.api = Api(self.conf['server'])
        self.sessions = []
        self.names = {}
        self.state = 'loading'   # loading | ok | signed_out | offline
        self.error = ''
        self.polls = 0
        self.poll_lock = threading.Lock()
        self.action_seq = 0      # bumped by pause/resume; stale polls are ignored
        self.lead_project = None  # the timer shown in the top bar (sticky)
        self.shown_projects = []
        self.note = None          # (message, until) shown in place of the status
        self.poll_source = None
        self.suspended = False    # screen locked or system asleep: no polling

        self.ind = AppIndicator3.Indicator.new(
            APP_ID, 'ptt-idle', AppIndicator3.IndicatorCategory.APPLICATION_STATUS)
        self.ind.set_icon_theme_path(ICON_DIR)
        self.ind.set_status(AppIndicator3.IndicatorStatus.ACTIVE)
        self.ind.set_title('Project Time Tracker')

        self.menu = Gtk.Menu()
        self.session_items = []   # [(row item, submenu action item, project)]
        self.sep_sessions = Gtk.SeparatorMenuItem()
        self.status_item = Gtk.MenuItem(label='Connecting…')
        self.status_item.set_sensitive(False)
        self.toggle_item = self._item('Pause', self.on_toggle_lead)
        self.pause_all_item = self._item('❚❚   Pause all timers', self.on_pause_all)
        self.sep_top = Gtk.SeparatorMenuItem()
        self.open_item = self._item('Open Time Tracker', self.on_open)
        self.refresh_item = self._item('Refresh now', lambda *_: self.poll_async())
        self.sign_item = self._item('Sign in…', self.on_sign)
        self.server_item = self._item('Server address…', self.on_server)
        self.quit_item = self._item('Quit', lambda *_: Gtk.main_quit())
        for w in (self.status_item, self.toggle_item, self.pause_all_item, self.sep_top,
                  self.sep_sessions, self.open_item, self.refresh_item,
                  Gtk.SeparatorMenuItem(), self.sign_item, self.server_item,
                  Gtk.SeparatorMenuItem(), self.quit_item):
            self.menu.append(w)
        self.menu.show_all()
        self.ind.set_menu(self.menu)
        # Middle-click on the indicator pauses/resumes the main timer
        self.ind.set_secondary_activate_target(self.toggle_item)

        self.render()
        self.poll_async()
        GLib.timeout_add_seconds(1, self.on_tick)
        self.schedule_poll()
        self.watch_lock_and_sleep()
        if not self.api.cookie:
            GLib.idle_add(self.ask_login)

    @staticmethod
    def _item(label, handler):
        item = Gtk.MenuItem(label=label)
        item.connect('activate', handler)
        return item

    # ---- polling (network off the UI thread) ----

    def schedule_poll(self):
        if self.poll_source:
            GLib.source_remove(self.poll_source)
        delay = POLL_ACTIVE if self.sessions else POLL_IDLE
        self.poll_source = GLib.timeout_add_seconds(delay, self.on_poll_timer)

    def on_poll_timer(self):
        self.poll_source = None
        if not self.suspended:
            self.poll_async()
        self.schedule_poll()
        return False

    # ---- pause while the screen is locked or the laptop sleeps ----

    def watch_lock_and_sleep(self):
        try:
            session = Gio.bus_get_sync(Gio.BusType.SESSION, None)
            session.signal_subscribe(None, 'org.gnome.ScreenSaver', 'ActiveChanged',
                                     '/org/gnome/ScreenSaver', None, Gio.DBusSignalFlags.NONE,
                                     self.on_lock_signal)
        except GLib.Error:
            pass
        try:
            system = Gio.bus_get_sync(Gio.BusType.SYSTEM, None)
            system.signal_subscribe('org.freedesktop.login1', 'org.freedesktop.login1.Manager',
                                    'PrepareForSleep', '/org/freedesktop/login1', None,
                                    Gio.DBusSignalFlags.NONE, self.on_lock_signal)
        except GLib.Error:
            pass

    def on_lock_signal(self, _conn, _sender, _path, _iface, _signal, params):
        self.set_suspended(bool(params.unpack()[0]))

    def set_suspended(self, suspended):
        if suspended == self.suspended:
            return
        self.suspended = suspended
        if not suspended:
            # unlocked / woke up: catch up at once
            self.poll_async()
            self.schedule_poll()
            self.render()

    def poll_async(self):
        if self.poll_lock.locked():
            return
        threading.Thread(target=self._poll, daemon=True).start()

    def _poll(self):
        with self.poll_lock:
            seq = self.action_seq
            try:
                sessions = self.api.sessions()
                names = None
                if not self.names or self.polls % PROJECTS_EVERY == 0 or any(
                        s.get('project') not in self.names for s in sessions):
                    names = self.api.projects()
                result = ('ok', sessions, names, '')
            except NotSignedIn:
                result = ('signed_out', [], None, '')
            except Exception as err:  # offline, DNS, 5xx...
                result = ('offline', None, None, str(getattr(err, 'reason', err)))
            self.polls += 1
            if seq != self.action_seq and result[0] == 'ok':
                # a pause/resume happened while this poll was in flight; its
                # list may predate it, so keep the local copy this time
                result = ('ok', None, result[2], '')
            GLib.idle_add(self._apply, *result)

    def _apply(self, state, sessions, names, error):
        had_sessions = bool(self.sessions)
        was_signed_out = self.state == 'signed_out'
        self.state = state
        self.error = error
        if sessions is not None:
            self.sessions = [s for s in sessions if s.get('timeBegan')]
        if names:
            self.names = names
        if state == 'signed_out' and not was_signed_out and self.api.cookie:
            # cookie expired or password changed: forget it and ask again
            self.api.cookie = None
            write_cookie(None)
        self.rebuild_session_items()
        self.render()
        if bool(self.sessions) != had_sessions:
            self.schedule_poll()  # switch between active and idle polling
        return False

    # ---- rendering ----

    def ordered(self):
        # running first, then by start time (oldest first)
        return sorted(self.sessions, key=lambda s: (not s.get('running'), parse_ts(s.get('timeBegan')) or 0))

    def name_of(self, s):
        return self.names.get(s.get('project'), 'Project')

    def find(self, project):
        return next((s for s in self.sessions if s.get('project') == project), None)

    def lead(self):
        """The timer shown in the top bar. Sticky, so pausing it does not
        swap the label to another project."""
        ordered = self.ordered()
        if not ordered:
            self.lead_project = None
            return None
        s = self.find(self.lead_project)
        if s is None:
            s = ordered[0]
            self.lead_project = s.get('project')
        return s

    def rebuild_session_items(self):
        projects = [s.get('project') for s in self.ordered()]
        if projects == self.shown_projects:
            return
        self.shown_projects = projects
        for row, _, _ in self.session_items:
            self.menu.remove(row)
        self.session_items = []
        base = self.menu.get_children().index(self.sep_top) + 1
        for i, project in enumerate(projects):
            row = Gtk.MenuItem(label='')
            sub = Gtk.Menu()
            action = Gtk.MenuItem(label='')
            action.connect('activate', lambda _w, p=project: self.toggle(p))
            sub.append(action)
            sub.append(self._item('Open in Time Tracker', self.on_open))
            sub.show_all()
            row.set_submenu(sub)
            row.show()
            self.menu.insert(row, base + i)
            self.session_items.append((row, action, project))
        self.sep_sessions.set_visible(bool(self.session_items))

    def on_tick(self):
        if not self.suspended:  # nobody can see the top bar
            self.render()
        return True

    def render(self):
        now = time.time()
        ordered = self.ordered()

        # menu rows (each has a Pause/Resume submenu)
        for row, action, project in self.session_items:
            s = self.find(project)
            if not s:
                continue
            mark = '●' if s.get('running') else '❚❚'
            row.set_label('%s  %s   %s' % (mark, hms(elapsed_seconds(s, now)), self.name_of(s)))
            action.set_label('❚❚   Pause' if s.get('running') else '▶   Resume')

        running = [s for s in ordered if s.get('running')]
        lead = self.lead()
        if lead:
            verb = '❚❚   Pause' if lead.get('running') else '▶   Resume'
            self.toggle_item.set_label('%s  %s' % (verb, short(self.name_of(lead), 34)))
        self.toggle_item.set_visible(lead is not None and self.state != 'signed_out')
        self.pause_all_item.set_visible(len(running) > 1)
        self.sep_top.set_visible(lead is not None)

        if self.state == 'signed_out':
            icon, label, guide = 'ptt-error', 'Sign in', 'Sign in'
            status = 'Not signed in'
        elif self.state == 'offline' and not ordered:
            icon, label, guide = 'ptt-error', '', ''
            status = 'Offline: %s' % (self.error or 'cannot reach server')
        elif ordered:
            extra = len(ordered) - 1
            label = '%s · %s' % (hms(elapsed_seconds(lead, now)), short(self.name_of(lead)))
            if extra:
                label += '  +%d' % extra
            guide = '00:00:00 · ' + 'M' * NAME_CHARS + '  +9'
            icon = 'ptt-running' if running else 'ptt-paused'
            if running:
                status = '%d timer%s running' % (len(running), '' if len(running) == 1 else 's')
            else:
                status = 'All timers paused'
            if self.state == 'offline':
                status += ' (offline, last known)'
        else:
            icon, label, guide = 'ptt-idle', '', ''
            status = 'No timer running' if self.state == 'ok' else 'Connecting…'

        self.ind.set_icon_full(icon, status)
        self.ind.set_label(label, guide)
        if self.note and self.note[1] > now:
            status = self.note[0]
        self.status_item.set_label(status)
        self.sign_item.set_label('Sign out' if self.api.cookie else 'Sign in…')

    # ---- actions ----

    def on_toggle_lead(self, *_):
        lead = self.lead()
        if lead:
            self.toggle(lead.get('project'))

    def on_pause_all(self, *_):
        for s in list(self.sessions):
            if s.get('running'):
                self.toggle(s.get('project'))

    def toggle(self, project):
        s = self.find(project)
        if not s:
            return
        want_running = not s.get('running')
        # Optimistic update so the clock reacts at once; the server's answer
        # replaces it a moment later.
        now_iso = datetime.now(timezone.utc).isoformat()
        if want_running:
            stopped = parse_ts(s.get('timeStopped'))
            if stopped:
                s['stoppedDuration'] = float(s.get('stoppedDuration') or 0) + (time.time() - stopped) * 1000
            s['running'] = True
            self.lead_project = project
        else:
            s['running'] = False
            s['timeStopped'] = now_iso
        self.action_seq += 1
        self.rebuild_session_items()
        self.render()
        threading.Thread(target=self._send_toggle, args=(project, want_running), daemon=True).start()

    def _send_toggle(self, project, want_running):
        try:
            updated = self.api.set_running(project, want_running)
            GLib.idle_add(self._toggled, project, updated, None)
        except NotSignedIn:
            GLib.idle_add(self._apply, 'signed_out', [], None, '')
        except Exception as err:
            GLib.idle_add(self._toggled, project, None, str(getattr(err, 'reason', err)))

    def _toggled(self, project, updated, error):
        self.action_seq += 1
        if updated:
            self.sessions = [updated if s.get('project') == project else s for s in self.sessions]
            self.rebuild_session_items()
            self.render()
        else:
            self.note = ('Could not update: %s' % error, time.time() + 8)
            self.poll_async()  # get back in step with the server
        return False

    def on_open(self, *_):
        webbrowser.open(self.conf['server'] + '/#/TrackTime')

    def on_sign(self, *_):
        if self.api.cookie:
            threading.Thread(target=self.api.logout, daemon=True).start()
            self.api.cookie = None
            self.sessions = []
            self._apply('signed_out', [], None, '')
        else:
            self.ask_login()

    def ask_login(self):
        dlg = Gtk.Dialog(title='Sign in to Time Tracker', modal=True)
        dlg.set_default_size(340, -1)
        dlg.set_keep_above(True)
        dlg.add_button('Cancel', Gtk.ResponseType.CANCEL)
        ok = dlg.add_button('Sign in', Gtk.ResponseType.OK)
        ok.get_style_context().add_class('suggested-action')
        dlg.set_default_response(Gtk.ResponseType.OK)

        box = dlg.get_content_area()
        box.set_spacing(8)
        box.set_border_width(16)
        server = Gtk.Label(xalign=0)
        server.set_markup('<small>%s</small>' % GLib.markup_escape_text(self.conf['server']))
        user = Gtk.Entry(placeholder_text='Username', activates_default=True)
        pw = Gtk.Entry(placeholder_text='Password', visibility=False, activates_default=True)
        err = Gtk.Label(xalign=0)
        for w in (server, user, pw, err):
            box.add(w)
        dlg.show_all()
        err.hide()

        while dlg.run() == Gtk.ResponseType.OK:
            try:
                self.api.login(user.get_text().strip(), pw.get_text())
            except ValueError as e:
                err.set_markup('<span foreground="#e5484d">%s</span>' % GLib.markup_escape_text(str(e)))
                err.show()
                pw.set_text('')
                continue
            except Exception as e:
                err.set_markup('<span foreground="#e5484d">Cannot reach server: %s</span>'
                               % GLib.markup_escape_text(str(getattr(e, 'reason', e))))
                err.show()
                continue
            self.state = 'loading'
            self.poll_async()
            break
        dlg.destroy()
        return False

    def on_server(self, *_):
        dlg = Gtk.Dialog(title='Time Tracker server', modal=True)
        dlg.add_button('Cancel', Gtk.ResponseType.CANCEL)
        dlg.add_button('Save', Gtk.ResponseType.OK)
        dlg.set_default_response(Gtk.ResponseType.OK)
        box = dlg.get_content_area()
        box.set_border_width(16)
        entry = Gtk.Entry(text=self.conf['server'], activates_default=True, width_chars=36)
        box.add(entry)
        dlg.show_all()
        if dlg.run() == Gtk.ResponseType.OK:
            url = entry.get_text().strip().rstrip('/')
            if url and url != self.conf['server']:
                self.conf['server'] = url
                save_config(self.conf)
                self.api.logout()
                self.api = Api(url)
                self.sessions, self.names = [], {}
                self._apply('signed_out', [], None, '')
                GLib.idle_add(self.ask_login)
        dlg.destroy()


def main():
    if '--server' in sys.argv:
        conf = load_config()
        conf['server'] = sys.argv[sys.argv.index('--server') + 1].rstrip('/')
        save_config(conf)
    Indicator()
    Gtk.main()


if __name__ == '__main__':
    main()
