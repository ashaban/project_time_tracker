--
-- PostgreSQL database dump
--

\restrict BxZXc7JHgCxzQjSLftzR2qLTTXsO0CMwfKFzcR8qoxrexgTw63OT4ctJmSfMZU4

-- Dumped from database version 17.7 (Ubuntu 17.7-0ubuntu0.25.04.1)
-- Dumped by pg_dump version 17.7 (Ubuntu 17.7-0ubuntu0.25.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: hours; Type: TABLE; Schema: public; Owner: timetracker
--

CREATE TABLE public.hours (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    seq bigint NOT NULL,
    project_id text NOT NULL,
    task text,
    "time" text NOT NULL,
    date timestamp with time zone NOT NULL,
    end_date timestamp with time zone
);


ALTER TABLE public.hours OWNER TO timetracker;

--
-- Name: hours_seq_seq; Type: SEQUENCE; Schema: public; Owner: timetracker
--

CREATE SEQUENCE public.hours_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.hours_seq_seq OWNER TO timetracker;

--
-- Name: hours_seq_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: timetracker
--

ALTER SEQUENCE public.hours_seq_seq OWNED BY public.hours.seq;


--
-- Name: projects; Type: TABLE; Schema: public; Owner: timetracker
--

CREATE TABLE public.projects (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    seq bigint NOT NULL,
    name text NOT NULL,
    date timestamp with time zone NOT NULL,
    code text NOT NULL,
    status text,
    category text DEFAULT 'side'::text NOT NULL
);


ALTER TABLE public.projects OWNER TO timetracker;

--
-- Name: projects_seq_seq; Type: SEQUENCE; Schema: public; Owner: timetracker
--

CREATE SEQUENCE public.projects_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.projects_seq_seq OWNER TO timetracker;

--
-- Name: projects_seq_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: timetracker
--

ALTER SEQUENCE public.projects_seq_seq OWNED BY public.projects.seq;


--
-- Name: sessions; Type: TABLE; Schema: public; Owner: timetracker
--

CREATE TABLE public.sessions (
    project_id text NOT NULL,
    time_data jsonb NOT NULL
);


ALTER TABLE public.sessions OWNER TO timetracker;

--
-- Name: hours seq; Type: DEFAULT; Schema: public; Owner: timetracker
--

ALTER TABLE ONLY public.hours ALTER COLUMN seq SET DEFAULT nextval('public.hours_seq_seq'::regclass);


--
-- Name: projects seq; Type: DEFAULT; Schema: public; Owner: timetracker
--

ALTER TABLE ONLY public.projects ALTER COLUMN seq SET DEFAULT nextval('public.projects_seq_seq'::regclass);


--
-- Name: hours hours_pkey; Type: CONSTRAINT; Schema: public; Owner: timetracker
--

ALTER TABLE ONLY public.hours
    ADD CONSTRAINT hours_pkey PRIMARY KEY (id);


--
-- Name: projects projects_name_key; Type: CONSTRAINT; Schema: public; Owner: timetracker
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_name_key UNIQUE (name);


--
-- Name: projects projects_pkey; Type: CONSTRAINT; Schema: public; Owner: timetracker
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: timetracker
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (project_id);


--
-- Name: hours_date_idx; Type: INDEX; Schema: public; Owner: timetracker
--

CREATE INDEX hours_date_idx ON public.hours USING btree (date);


--
-- Name: hours hours_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: timetracker
--

ALTER TABLE ONLY public.hours
    ADD CONSTRAINT hours_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id);


--
-- PostgreSQL database dump complete
--

\unrestrict BxZXc7JHgCxzQjSLftzR2qLTTXsO0CMwfKFzcR8qoxrexgTw63OT4ctJmSfMZU4

