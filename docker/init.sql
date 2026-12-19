-- Local development only. The app connects as ithuru_app, which row-level security applies to.
CREATE ROLE ithuru_app LOGIN PASSWORD 'ithuru_app';
CREATE DATABASE ithuru_test OWNER ithuru;
