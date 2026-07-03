SET session_replication_role = replica;

--
-- PostgreSQL database dump
--

-- \restrict DMJviEn7DyXTsdvApy7IlWUxJD4J0fcVVBeAWLaX7ex725J98Yc0s1pYsHagkr8

-- Dumped from database version 17.6
-- Dumped by pg_dump version 17.6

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

--
-- Data for Name: audit_log_entries; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: custom_oauth_providers; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: flow_state; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--

INSERT INTO "auth"."flow_state" ("id", "user_id", "auth_code", "code_challenge_method", "code_challenge", "provider_type", "provider_access_token", "provider_refresh_token", "created_at", "updated_at", "authentication_method", "auth_code_issued_at", "invite_token", "referrer", "oauth_client_state_id", "linking_target_id", "email_optional") VALUES
	('d8026666-8f0b-4fa4-84d0-694c1c56a1e6', 'e4300f3d-91bc-42a1-94ea-3d8ad2988437', 'f0a20a75-3131-48d7-a7b9-a45a210c2cec', 's256', 'K8D5cqSpbIBIUX9El9LpkF_zsDB4lW3nvsMUobVoRxc', 'email', '', '', '2026-06-29 09:42:53.847029+00', '2026-06-29 09:42:53.847029+00', 'email/signup', NULL, NULL, NULL, NULL, NULL, false),
	('e646ee3e-17db-4a81-aa00-e67f0763a75b', 'e4300f3d-91bc-42a1-94ea-3d8ad2988437', '29d1581f-8866-4712-9345-463b41829b91', 's256', 'MN_H2c88-qG2Fq0N_1PFRCro-XV9C0Lsq3rfzS5OBB0', 'email', '', '', '2026-06-29 09:52:04.121096+00', '2026-06-29 09:52:04.121096+00', 'email/signup', NULL, NULL, NULL, NULL, NULL, false),
	('04924c01-75e4-4974-9eb3-cc494eaf1f50', NULL, '82c9c865-deff-4e76-8033-e5291d80e214', 's256', '08yGnEZWoCJd2HWrmPoac4D6pqateUND9TKlgWMrLW0', 'google', '', '', '2026-07-01 11:45:01.57961+00', '2026-07-01 11:45:01.57961+00', 'oauth', NULL, NULL, 'https://chip-chaplain-tapeless.ngrok-free.dev/auth/callback', NULL, NULL, false),
	('0301e176-ab47-45bf-935d-8b9230be2465', '6ede573a-88ee-4627-b382-bcea27da7e5f', 'a263d5d5-365c-4721-aadf-79631d3e40db', 's256', 'eN6Pdjm6kT2FTH0j60kZ4TCssmlVrrMo2gEux0cA3Tw', 'google', 'ya29.a0AT3oNZ8mMpwK-rldT_-UgpFfZNW_J7LffM5mHRF-LpCDKp5weMfUATopwJ-mckge5O_id0pF_b22V9ME21DCnblygcTMhbOuDwf2uRvV-rCb454gpDIcv00p9Eh648Ue5zc86QhIBovxBEI29dMI17ZJTXvFVuOMc_gatSBuiAyN_PZwd1hTuigGg3fJ0faUkaOi4C0aCgYKAWkSARUSFQHGX2MiQCGCg0ER2vXjN8nJ3B8Kdw0206', '1//03ne7h7zWrZ-wCgYIARAAGAMSNwF-L9Ir8PZsfdAeNayTh2sBazhRwVNd18G6M6qe81wl8ReYcTFsxzEnKzfYmN3PHh6lnpBedf8', '2026-07-01 11:53:55.154607+00', '2026-07-01 11:54:28.487193+00', 'oauth', '2026-07-01 11:54:28.487127+00', NULL, 'https://chip-chaplain-tapeless.ngrok-free.dev/auth/callback', NULL, NULL, false),
	('9fd58c5d-e499-4d78-a71a-11fca9de6c32', '6ede573a-88ee-4627-b382-bcea27da7e5f', '917ae49c-2209-4c4a-af98-9ee225941bc4', 's256', 'HWKnylK86JDCaR7FAl3Hh8I9A1BLW4M9eUIfL7CUryE', 'google', 'ya29.a0AT3oNZ9ny7wVXZ4jr9-68eHxwEDcbmBZ3rxHNfXowuRyCoDgCqPrqEMJfEsuQvH7Ij4XhFHoGWWGWQ2zhk-gzPZwHEcC1REaZRjXwGAGommPmf78qsDX84LExWa_EN4IJTrOPTNyCM2yyOqc6TfBBG6jv8c_okm6R3-aS8Sokg0DqGifVId7uduZB0B3QvmNwkQZMDAaCgYKAdwSARUSFQHGX2MiCAYNRjKxDTUuF9Dc0tRoFA0206', '1//039Ek3zebLJZvCgYIARAAGAMSNwF-L9Irurry_mKKafxejvvTqF1be3DlOxsfvlZM00CBVe1cr2jKLnFus_ohEBYxxJRiycUMa6g', '2026-07-01 13:47:46.897728+00', '2026-07-01 13:48:14.158935+00', 'oauth', '2026-07-01 13:48:14.158885+00', NULL, 'https://chip-chaplain-tapeless.ngrok-free.dev/auth/callback', NULL, NULL, false),
	('47310a67-e768-4775-820c-817bb2638a3e', '6ede573a-88ee-4627-b382-bcea27da7e5f', 'a44aac5b-3d27-4716-a455-9c865961ee43', 's256', 'ffZ3DxJt7Q2d2nZHTf6gJ9uhG0WKJ5r4vJrKHZTpc_0', 'google', 'ya29.a0AT3oNZ-7mmTJ94-4oZIj-skf5wSzX4yh94o0wHGW_82-Xr_Thn3ByZ1JOYlBg-8UDmNKIkKaZHQ6EDBr4XbV6LXCNDRu1jCU3FkvhFb9vVGjvkFweQ95SlLstwJwJzslEW00D6lZNqXwV3ereQD8ynlR5COEv7WaljdACxDEv3QLx-rcdfeE30pOoKsY3b7G6nEYoEQaCgYKAU8SARUSFQHGX2MiZgfJCsYka_pSKDreZ_wkfg0206', '1//03QSexzbwBrqwCgYIARAAGAMSNwF-L9IrRAfXOY7LrTMESL02Q5wMnH5DZBZvAdvXw2whljdrzczZ1VYyAbEdbjcQzM8XzC5dV2A', '2026-07-01 14:57:10.372198+00', '2026-07-01 14:57:45.128349+00', 'oauth', '2026-07-01 14:57:45.128298+00', NULL, 'https://chip-chaplain-tapeless.ngrok-free.dev/auth/callback?type=calendar', NULL, NULL, false),
	('3bf1b7ec-6f97-4bf6-89d6-780f1a16b9cb', '6ede573a-88ee-4627-b382-bcea27da7e5f', '6d97fcee-b015-4452-9488-998ed1ebadcb', 's256', 'TReJGdi6iqiHsU_yR497OZUvwCfnEU05KCSpm9m1r-s', 'google', 'ya29.a0AT3oNZ8Gv0HxS1SVv5FrJ86Ivi58gdzUtnk3uZa8ec-Ak4y_Y95fpMcrPKX_prt-SjLEWPAnoOauxXfGR2qqQWey8bESf-vZagypWNshAX5SqARa1Db8lAhsihugPFxUVSEkC8P3WxHuESDfHXuW3e1ROxFSxtdKN1NE4s3sL_x2-mX6h2MzukHnd-75dE2UrQYg-cwaCgYKAfsSARUSFQHGX2MiQwue-Y4Pwk6gH0wiMijmGw0206', '1//03pP6o_mgFNJzCgYIARAAGAMSNwF-L9IrPONtoT0Nkb1quLwrLi7YqVBD_0yPrjmv7nv0W1BAjYDwhYB_2F4umUVlo--VoC_5XyA', '2026-07-01 18:18:10.555224+00', '2026-07-01 18:18:32.448081+00', 'oauth', '2026-07-01 18:18:32.448029+00', NULL, 'https://chip-chaplain-tapeless.ngrok-free.dev/auth/callback?type=calendar', NULL, NULL, false);


--
-- Data for Name: users; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--

INSERT INTO "auth"."users" ("instance_id", "id", "aud", "role", "email", "encrypted_password", "email_confirmed_at", "invited_at", "confirmation_token", "confirmation_sent_at", "recovery_token", "recovery_sent_at", "email_change_token_new", "email_change", "email_change_sent_at", "last_sign_in_at", "raw_app_meta_data", "raw_user_meta_data", "is_super_admin", "created_at", "updated_at", "phone", "phone_confirmed_at", "phone_change", "phone_change_token", "phone_change_sent_at", "email_change_token_current", "email_change_confirm_status", "banned_until", "reauthentication_token", "reauthentication_sent_at", "is_sso_user", "deleted_at", "is_anonymous") VALUES
	('00000000-0000-0000-0000-000000000000', '2b80aedc-bbcb-4f35-bc56-36be86c20d4d', 'authenticated', 'authenticated', 'villa30kay@gmail.com', '$2a$10$PUCU9sk5425opHTNZdHDDuFKa4PDUYODzI7iVYwDnfrR8mYgBM9Q6', '2026-06-29 19:37:28.120869+00', NULL, '', NULL, '', NULL, '', '', NULL, '2026-07-02 12:03:56.656646+00', '{"provider": "email", "providers": ["email"]}', '{"sub": "2b80aedc-bbcb-4f35-bc56-36be86c20d4d", "name": "Test User", "email": "villa30kay@gmail.com", "company": "Tester", "email_verified": true, "phone_verified": false}', NULL, '2026-06-29 19:37:28.08074+00', '2026-07-02 13:22:46.652925+00', NULL, NULL, '', '', NULL, '', 0, NULL, '', NULL, false, NULL, false),
	('00000000-0000-0000-0000-000000000000', 'eec39ace-ac1e-4cac-a590-22b740ef82bd', 'authenticated', 'authenticated', 'codeflowx1@gmail.com', '$2a$10$PpoFm8yrPVzdLNCutMh/wumpdiOl0Rgci1vXuUCIqeU4O3wUyrSKG', '2026-07-01 14:54:35.222453+00', NULL, '', NULL, '', NULL, '', '', NULL, '2026-07-02 04:17:50.454844+00', '{"provider": "email", "providers": ["email"]}', '{"sub": "eec39ace-ac1e-4cac-a590-22b740ef82bd", "name": "Kamarudeen Balogun", "email": "codeflowx1@gmail.com", "company": "CodeFlowX", "email_verified": true, "phone_verified": false}', NULL, '2026-07-01 14:54:35.176676+00', '2026-07-02 04:17:50.489719+00', NULL, NULL, '', '', NULL, '', 0, NULL, '', NULL, false, NULL, false),
	('00000000-0000-0000-0000-000000000000', '6ede573a-88ee-4627-b382-bcea27da7e5f', 'authenticated', 'authenticated', 'affiliatetoolspro@gmail.com', NULL, '2026-07-01 10:49:40.824614+00', NULL, '', NULL, '', NULL, '', '', NULL, '2026-07-01 11:29:46.283228+00', '{"provider": "google", "providers": ["google"]}', '{"iss": "https://accounts.google.com", "sub": "114713497769081858558", "email": "affiliatetoolspro@gmail.com", "provider_id": "114713497769081858558", "email_verified": true, "phone_verified": false}', NULL, '2026-07-01 10:49:40.796736+00', '2026-07-01 18:18:32.445689+00', NULL, NULL, '', '', NULL, '', 0, NULL, '', NULL, false, NULL, false);


--
-- Data for Name: identities; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--

INSERT INTO "auth"."identities" ("provider_id", "user_id", "identity_data", "provider", "last_sign_in_at", "created_at", "updated_at", "id") VALUES
	('2b80aedc-bbcb-4f35-bc56-36be86c20d4d', '2b80aedc-bbcb-4f35-bc56-36be86c20d4d', '{"sub": "2b80aedc-bbcb-4f35-bc56-36be86c20d4d", "name": "Test User", "email": "villa30kay@gmail.com", "company": "Tester", "email_verified": false, "phone_verified": false}', 'email', '2026-06-29 19:37:28.113164+00', '2026-06-29 19:37:28.113213+00', '2026-06-29 19:37:28.113213+00', '12231fce-9f3e-4c49-9d4d-3759a16dcb58'),
	('eec39ace-ac1e-4cac-a590-22b740ef82bd', 'eec39ace-ac1e-4cac-a590-22b740ef82bd', '{"sub": "eec39ace-ac1e-4cac-a590-22b740ef82bd", "name": "Kamarudeen Balogun", "email": "codeflowx1@gmail.com", "company": "CodeFlowX", "email_verified": false, "phone_verified": false}', 'email', '2026-07-01 14:54:35.213298+00', '2026-07-01 14:54:35.21336+00', '2026-07-01 14:54:35.21336+00', '4f68d3da-b13e-4917-8c58-2d1dc90dffda'),
	('114713497769081858558', '6ede573a-88ee-4627-b382-bcea27da7e5f', '{"iss": "https://accounts.google.com", "sub": "114713497769081858558", "email": "affiliatetoolspro@gmail.com", "provider_id": "114713497769081858558", "email_verified": true, "phone_verified": false}', 'google', '2026-07-01 10:49:40.816349+00', '2026-07-01 10:49:40.816415+00', '2026-07-01 18:18:32.43462+00', 'd8f4d623-238d-4351-a371-f8361b34cb2c');


--
-- Data for Name: instances; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: oauth_clients; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: sessions; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--

INSERT INTO "auth"."sessions" ("id", "user_id", "created_at", "updated_at", "factor_id", "aal", "not_after", "refreshed_at", "user_agent", "ip", "tag", "oauth_client_id", "refresh_token_hmac_key", "refresh_token_counter", "scopes") VALUES
	('a1f20d05-8b58-4834-90f5-02fc994f819c', '2b80aedc-bbcb-4f35-bc56-36be86c20d4d', '2026-07-02 12:03:56.65865+00', '2026-07-02 13:22:46.717086+00', NULL, 'aal1', NULL, '2026-07-02 13:22:46.716954', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36', '102.89.84.25', NULL, NULL, NULL, NULL, NULL),
	('e5142ea8-82df-4068-9e46-d44acc74cf05', '6ede573a-88ee-4627-b382-bcea27da7e5f', '2026-07-01 10:49:44.928264+00', '2026-07-01 10:49:44.928264+00', NULL, 'aal1', NULL, NULL, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36', '82.102.23.115', NULL, NULL, NULL, NULL, NULL),
	('17b9b4d5-c38c-4880-97d3-5da9f28a64f2', '6ede573a-88ee-4627-b382-bcea27da7e5f', '2026-07-01 11:29:46.283324+00', '2026-07-01 11:29:46.283324+00', NULL, 'aal1', NULL, NULL, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36', '82.102.23.115', NULL, NULL, NULL, NULL, NULL),
	('38a2e6f4-5e61-4aeb-9a5e-94a5d8f69cc0', 'eec39ace-ac1e-4cac-a590-22b740ef82bd', '2026-07-02 04:17:50.456254+00', '2026-07-02 04:17:50.456254+00', NULL, 'aal1', NULL, NULL, 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36', '102.89.83.39', NULL, NULL, NULL, NULL, NULL);


--
-- Data for Name: mfa_amr_claims; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--

INSERT INTO "auth"."mfa_amr_claims" ("session_id", "created_at", "updated_at", "authentication_method", "id") VALUES
	('e5142ea8-82df-4068-9e46-d44acc74cf05', '2026-07-01 10:49:44.939156+00', '2026-07-01 10:49:44.939156+00', 'oauth', '08198d29-c560-45bd-b124-90b78739fed5'),
	('17b9b4d5-c38c-4880-97d3-5da9f28a64f2', '2026-07-01 11:29:46.286064+00', '2026-07-01 11:29:46.286064+00', 'oauth', 'ac1b61a4-bc51-47af-9d3b-d34db718bfb4'),
	('38a2e6f4-5e61-4aeb-9a5e-94a5d8f69cc0', '2026-07-02 04:17:50.502942+00', '2026-07-02 04:17:50.502942+00', 'password', 'cfd40850-90d3-42ad-8ed8-0f9e247c8546'),
	('a1f20d05-8b58-4834-90f5-02fc994f819c', '2026-07-02 12:03:56.69993+00', '2026-07-02 12:03:56.69993+00', 'password', 'e315eb1f-c06d-4e26-9b33-206e2a330569');


--
-- Data for Name: mfa_factors; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: mfa_challenges; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: oauth_authorizations; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: oauth_client_states; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: oauth_consents; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: one_time_tokens; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: refresh_tokens; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--

INSERT INTO "auth"."refresh_tokens" ("instance_id", "id", "token", "user_id", "revoked", "created_at", "updated_at", "parent", "session_id") VALUES
	('00000000-0000-0000-0000-000000000000', 113, 'xm4arshne4fb', 'eec39ace-ac1e-4cac-a590-22b740ef82bd', false, '2026-07-02 04:17:50.48678+00', '2026-07-02 04:17:50.48678+00', NULL, '38a2e6f4-5e61-4aeb-9a5e-94a5d8f69cc0'),
	('00000000-0000-0000-0000-000000000000', 80, 'tshaxwe5v7oa', '6ede573a-88ee-4627-b382-bcea27da7e5f', false, '2026-07-01 10:49:44.936538+00', '2026-07-01 10:49:44.936538+00', NULL, 'e5142ea8-82df-4068-9e46-d44acc74cf05'),
	('00000000-0000-0000-0000-000000000000', 119, 'z7iglwufgteb', '2b80aedc-bbcb-4f35-bc56-36be86c20d4d', true, '2026-07-02 12:03:56.689464+00', '2026-07-02 13:22:46.618144+00', NULL, 'a1f20d05-8b58-4834-90f5-02fc994f819c'),
	('00000000-0000-0000-0000-000000000000', 120, 'uv6xsdgapkxq', '2b80aedc-bbcb-4f35-bc56-36be86c20d4d', false, '2026-07-02 13:22:46.64144+00', '2026-07-02 13:22:46.64144+00', 'z7iglwufgteb', 'a1f20d05-8b58-4834-90f5-02fc994f819c'),
	('00000000-0000-0000-0000-000000000000', 83, 'gosnznvfsfn7', '6ede573a-88ee-4627-b382-bcea27da7e5f', false, '2026-07-01 11:29:46.284599+00', '2026-07-01 11:29:46.284599+00', NULL, '17b9b4d5-c38c-4880-97d3-5da9f28a64f2');


--
-- Data for Name: sso_providers; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: saml_providers; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: saml_relay_states; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: sso_domains; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: webauthn_challenges; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: webauthn_credentials; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."_prisma_migrations" ("id", "checksum", "finished_at", "migration_name", "logs", "rolled_back_at", "started_at", "applied_steps_count") VALUES
	('8772d2aa-7c09-41d8-ba12-891c8abca76e', '3aed09ca2d2630b802400ffc7bfb6201f5dcaa1131774f515192c1dcb55a9c03', '2026-07-02 13:48:36.116051+00', '20240101000000_baseline', '', NULL, '2026-07-02 13:48:36.116051+00', 0);


--
-- Data for Name: organizations; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."organizations" ("id", "name", "domain", "industry", "companySize", "revenue", "techStack", "location", "description", "createdAt", "updatedAt", "plan", "stripeCustomerId", "trialEndsAt", "subscriptionEndsAt", "maxLeads", "maxEmailAccounts", "maxSubAccounts") VALUES
	('d820b341-1afd-4489-8e8d-fbf9fb2c9ef7', 'CodeFlowX', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 10:55:16.162', '2026-06-29 10:55:16.162', 'free', NULL, '2026-07-13 10:55:16.162', NULL, 50, 1, 0),
	('d4209e80-50bc-4150-92d0-313170dffa4a', 'CodeFlowX', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 11:22:47.024', '2026-06-29 11:22:47.024', 'free', NULL, '2026-07-13 11:22:47.026', NULL, 50, 1, 0),
	('69cfbdca-dda3-4f5a-a302-93b2254a7446', 'Guggernot', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 12:33:20.937', '2026-06-29 12:33:20.937', 'free', NULL, '2026-07-13 12:33:20.937', NULL, 50, 1, 0),
	('57aa7224-b7a2-4271-9ead-125cab30fdab', 'Smittens', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 12:56:51.102', '2026-06-29 12:56:51.102', 'free', NULL, '2026-07-13 12:56:51.102', NULL, 50, 1, 0),
	('5a6adb06-298f-48bc-a3a9-a5c874f812f7', 'Dreamjot', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 13:42:12.842', '2026-06-29 13:42:12.842', 'free', NULL, '2026-07-13 13:42:12.842', NULL, 50, 1, 0),
	('cbe0b341-d8cb-455d-b778-3f08863796aa', 'Valoi', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 14:28:40.185', '2026-06-29 14:28:40.185', 'free', NULL, '2026-07-13 14:28:40.186', NULL, 50, 1, 0),
	('3c96a37f-82a6-45ac-86a2-d70951aeb699', 'Valoi', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 14:36:29.125', '2026-06-29 14:36:29.125', 'free', NULL, '2026-07-13 14:36:29.125', NULL, 50, 1, 0),
	('2fe9d29c-ca23-41be-a3cb-af7ec64137f3', 'Valoi', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 14:41:42.604', '2026-06-29 14:41:42.604', 'free', NULL, '2026-07-13 14:41:42.604', NULL, 50, 1, 0),
	('54b0451d-b776-4fd3-b5cf-60029e8915a2', 'Valoi', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 14:44:49.321', '2026-06-29 14:44:49.321', 'free', NULL, '2026-07-13 14:44:49.322', NULL, 50, 1, 0),
	('f430a16d-2742-47c3-acec-275091da197c', 'Beedeg', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 14:46:23.406', '2026-06-29 14:46:23.406', 'free', NULL, '2026-07-13 14:46:23.407', NULL, 50, 1, 0),
	('b6b7ffe0-336f-4a04-88aa-5b985f075105', 'Ajeds', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 14:53:17.047', '2026-06-29 14:53:17.047', 'free', NULL, '2026-07-13 14:53:17.047', NULL, 50, 1, 0),
	('b1156041-7b10-4a1a-ae51-e809474d2020', 'Serred', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 15:09:23.908', '2026-06-29 15:09:23.908', 'free', NULL, '2026-07-13 15:09:23.908', NULL, 50, 1, 0),
	('1b79fa5f-8922-4e09-8a58-f1498feef6e4', 'Valoi', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 15:15:52.15', '2026-06-29 15:15:52.15', 'free', NULL, '2026-07-13 15:15:52.15', NULL, 50, 1, 0),
	('4f7a35d9-f276-4cee-851e-ad68af6ed6c5', 'Gymi', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 15:24:53.177', '2026-06-29 15:24:53.177', 'free', NULL, '2026-07-13 15:24:53.177', NULL, 50, 1, 0),
	('e79408b1-c68f-43e8-990b-3dcf58f1e7c2', 'Reder', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 15:31:49.035', '2026-06-29 15:31:49.035', 'free', NULL, '2026-07-13 15:31:49.035', NULL, 50, 1, 0),
	('d22e17a3-ea7a-4138-99df-936ef4a0a20b', 'CodeFlowX', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 15:42:19.121', '2026-06-29 15:42:19.121', 'free', NULL, '2026-07-13 15:42:19.121', NULL, 50, 1, 0),
	('48b5b220-7b75-490f-8ce9-e218bd6db952', 'CodeFlowX', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 15:53:14.275', '2026-06-29 15:53:14.275', 'free', NULL, '2026-07-13 15:53:14.276', NULL, 50, 1, 0),
	('59882fbb-7fd9-4bff-8600-f7dde6033537', 'CodeFlowX', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 16:02:52.685', '2026-06-29 16:02:52.685', 'free', NULL, '2026-07-13 16:02:52.685', NULL, 50, 1, 0),
	('0eb5fd62-e159-4dcb-824f-b67548a1bd27', 'CodeFlowX', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 16:08:31.846', '2026-06-29 16:08:31.846', 'free', NULL, '2026-07-13 16:08:31.846', NULL, 50, 1, 0),
	('a5a850a6-94d7-4e15-94e6-1b029aaff5ec', 'CodeFlowX', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 16:13:23.477', '2026-06-29 16:13:23.477', 'free', NULL, '2026-07-13 16:13:23.477', NULL, 50, 1, 0),
	('c12c0e68-33c2-469f-8e72-0fc8a676ec06', 'CodeFlowX', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 16:18:11.917', '2026-06-29 16:18:11.917', 'free', NULL, '2026-07-13 16:18:11.918', NULL, 50, 1, 0),
	('9aa9071a-588b-4464-90ec-015068f3f938', 'CodeFlowX', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 16:28:03.955', '2026-06-29 16:28:03.955', 'free', NULL, '2026-07-13 16:28:03.956', NULL, 50, 1, 0),
	('6026a6ea-c533-4c48-a92f-dfb96c4cf3ab', 'CodeFlowX', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 16:45:48.152', '2026-06-29 16:45:48.152', 'free', NULL, '2026-07-13 16:45:48.153', NULL, 50, 1, 0),
	('23e569ae-6ea1-49d2-9630-9a3676018380', 'CodeFlowX', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 16:52:50.561', '2026-06-29 16:52:50.561', 'free', NULL, '2026-07-13 16:52:50.561', NULL, 50, 1, 0),
	('2584a0c0-c589-4ae0-8263-2347268b2e71', 'tester', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 17:06:33.694', '2026-06-29 17:06:33.694', 'free', NULL, '2026-07-13 17:06:33.694', NULL, 50, 1, 0),
	('cdbf7ed5-63da-4dc3-864b-b707a95ea533', 'CodeFlowX', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 17:52:01.402', '2026-06-29 17:52:01.402', 'free', NULL, '2026-07-13 17:52:01.403', NULL, 50, 1, 0),
	('252d8d29-1bbc-4278-95b8-2099b9c542fe', 'tester', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 18:04:14.97', '2026-06-29 18:04:14.97', 'free', NULL, '2026-07-13 18:04:14.971', NULL, 50, 1, 0),
	('9bac75dc-637c-46b5-b787-66d414a31946', 'Tester', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 18:38:44.375', '2026-06-29 18:38:44.375', 'free', NULL, '2026-07-13 18:38:44.375', NULL, 50, 1, 0),
	('79fa635f-017e-4d50-b1c6-7022c1f8ba1c', 'Tester', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 19:14:47.27', '2026-06-29 19:14:47.27', 'free', NULL, '2026-07-13 19:14:47.27', NULL, 50, 1, 0),
	('29776f3c-7c86-4cc0-b634-33d081c74567', 'Tester', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-29 19:37:32.989', '2026-06-29 19:37:32.989', 'free', NULL, '2026-07-13 19:37:32.989', NULL, 50, 1, 0),
	('org-vercel-1782795497826', 'Vercel', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-30 04:58:17.829', '2026-06-30 04:58:17.829', 'free', NULL, NULL, NULL, 50, 1, 0),
	('org-stripe-1782795499323', 'Stripe', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-30 04:58:19.326', '2026-06-30 04:58:19.326', 'free', NULL, NULL, NULL, 50, 1, 0),
	('org-microsoft-1782795502800', 'Microsoft', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-30 04:58:22.802', '2026-06-30 04:58:22.802', 'free', NULL, NULL, NULL, 50, 1, 0),
	('org-bill-&-melinda-gates-foundation-1782795504193', 'Bill & Melinda Gates Foundation', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-30 04:58:24.197', '2026-06-30 04:58:24.197', 'free', NULL, NULL, NULL, 50, 1, 0),
	('org-virgin-group-1782795505682', 'Virgin Group', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-30 04:58:25.686', '2026-06-30 04:58:25.686', 'free', NULL, NULL, NULL, 50, 1, 0),
	('org-thrive-global-1782795508008', 'Thrive Global', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-30 04:58:28.012', '2026-06-30 04:58:28.012', 'free', NULL, NULL, NULL, 50, 1, 0),
	('org-salesforce-1782795510182', 'Salesforce', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-06-30 04:58:30.186', '2026-06-30 04:58:30.186', 'free', NULL, NULL, NULL, 50, 1, 0),
	('446bd955-0b77-47d9-b50b-1a3274791793', 'CodeFlowX', NULL, NULL, NULL, NULL, '[]', NULL, NULL, '2026-07-01 14:54:38.436', '2026-07-01 14:54:38.436', 'free', NULL, '2026-07-15 14:54:38.437', NULL, 50, 1, 0);


--
-- Data for Name: campaigns; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: leads; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."leads" ("id", "name", "email", "phone", "title", "company", "location", "linkedin", "bio", "notes", "industry", "companySize", "companyWebsite", "interests", "source", "pipelineStage", "intentScore", "aiContextSummary", "aiSignals", "aiResearchData", "aiBio", "outreachSubject", "outreachBody", "outreachConfidence", "aiProcessing", "earnings", "closedAt", "unsubscribed", "unsubscribedAt", "lastActive", "allSources", "createdAt", "updatedAt", "organizationId", "campaignId") VALUES
	('cmr06epoi0001pkiog5q1lg3q', 'Kamarudeen Balogun', 'balogunkamarudeen.a@gmail.com', '+1 (555) 123-4567', 'AI Automation Specialist & Developer', 'CodeFlowX', 'Remote', 'linkedin.com/in/kamarudeen-balogun', NULL, NULL, NULL, NULL, NULL, NULL, 'WEB_FORM', 'INBOUND', 42, 'Kamarudeen Balogun is a technical practitioner operating at the intersection of AI and automation, likely serving as a key principal or early-stage founder at CodeFlowX. His dual title indicates he possesses both the strategic vision to architect automation workflows and the coding skills to implement them, suggesting a ''builder'' profile that values technical capability over pure management. The use of a personal Gmail address for professional contact implies he may be operating as a solopreneur, consultant, or is in the early stages of building his agency, which often signals high agility but limited administrative infrastructure.', '["Uses personal email (gmail.com) for business contact, suggesting an early-stage venture or consultancy model.","Title combines ''Specialist'' and ''Developer'', indicating a technical ''doer'' profile capable of hands-on implementation.","Company name ''CodeFlowX'' follows common naming conventions for boutique automation agencies or SaaS tools.","Likely a high-intent buyer for developer tools, AI APIs, and automation education resources."]', 'CodeFlowX appears to be a boutique firm or personal brand entity focused on AI implementation. The lead''s title suggests a focus on workflow automation, likely leveraging tools like Make, Zapier, or custom Python scripts.', NULL, 'CodeFlowX: scaling automation delivery', 'Kamarudeen, your dual role as AI Automation Specialist and Developer at CodeFlowX caught my attention—it''s clear you''re hands-on with both architecting and building automation solutions.

That builder profile is valuable, but it also means your ability to take on new clients is directly capped by your personal bandwidth. I work with technical founders like yourself who''ve hit that ceiling and need ways to accelerate implementation without compromising quality.

Would a 15-minute call next Tuesday work to walk through how others in your position have scaled their automation delivery?', 82, false, NULL, '2026-06-30 17:30:22.172', false, NULL, NULL, '["WEB_FORM"]', '2026-06-30 04:58:17.346', '2026-07-01 10:46:34.369', '29776f3c-7c86-4cc0-b634-33d081c74567', NULL),
	('cmr06ewnk000vpkioaxjsjjqs', 'Richard Branson', 'affiliatetoolspro@gmail.com', '+1 (555) 000-0003', 'Founder', 'Virgin Group', 'London, UK', 'linkedin.com/in/rbranson', NULL, NULL, NULL, NULL, NULL, NULL, 'CONFERENCE', 'INBOUND', 45, 'Richard Branson is the high-profile Founder of the Virgin Group, a globally renowned conglomerate that controls over 400 companies across diverse sectors including travel, telecommunications, financial services, and space tourism. As a serial entrepreneur and billionaire, he is known for his disruptive business strategies and significant influence in the global business community.', '["Executive status (Founder/C-Suite) indicates ultimate decision-making authority","Conglomerate business model suggests high potential for cross-industry partnerships","Strong personal brand presence indicates preference for visionary, high-level strategic discussions"]', 'Virgin Group is a leading international investment group with a portfolio spanning airlines, health, wellness, and tech. Branson is also a prominent philanthropist, having founded Virgin Unite, and is heavily involved in initiatives like The B Team and Ocean Unite.', NULL, NULL, NULL, NULL, false, NULL, NULL, false, NULL, NULL, '["CONFERENCE"]', '2026-06-30 04:58:26.384', '2026-07-02 03:50:42.181', '29776f3c-7c86-4cc0-b634-33d081c74567', NULL),
	('cmr06f0n6001fpkiok7pqgkns', 'Marc Benioff', 'marc@salesforce-test.com', '+1 (555) 000-0005', 'Chair & CEO', 'Salesforce', 'San Francisco, California', 'linkedin.com/in/marcbenioff', NULL, NULL, NULL, NULL, NULL, NULL, 'REFERRAL', 'INBOUND', 25, 'Marc Benioff is the Chair and CEO of Salesforce, a global leader in CRM and enterprise cloud computing. As the founder and public face of the company, he is a high-profile thought leader known for popularizing the Software-as-a-Service (SaaS) model and pioneering the ''1-1-1'' model of integrated corporate philanthropy. He maintains significant influence in the technology sector and frequently engages in discourse regarding the future of AI, stakeholder capitalism, and business ethics.', '["Pioneered the SaaS and cloud computing business model, indicating a high appetite for transformative technology","Deep focus on AI integration through Salesforce Einstein and Agentforce, suggesting active interest in automation and AI solutions","Strong advocacy for corporate social responsibility and equality initiatives","Public visibility suggests potential responsiveness to value-driven or mission-aligned partnerships"]', 'Benioff founded Salesforce in 1999 and has grown it into a Fortune 500 company with revenues exceeding $30 billion. He is currently focused on the company''s pivot to AI agents and the ''Data Cloud'' strategy to compete in the generative AI landscape. His leadership style emphasizes ''Ohana'' (family culture) and aggressive acquisition strategies to expand product capabilities. Outreach should be concise, executive-level, and aligned with Salesforce''s current strategic priority of AI-driven customer transformation.', NULL, NULL, NULL, NULL, false, NULL, NULL, false, NULL, NULL, '["REFERRAL"]', '2026-06-30 04:58:31.553', '2026-06-30 05:04:52.581', '29776f3c-7c86-4cc0-b634-33d081c74567', NULL),
	('cmr06eqn80005pkios2a2jixc', 'Sarah Chen', 'villa30kay@gmail.com', '+1 (415) 555-0198', 'Head of Infrastructure', 'Vercel', 'San Francisco, CA', 'linkedin.com/in/sarahchen-vercel', NULL, NULL, NULL, NULL, NULL, NULL, 'LINKEDIN', 'HIGH_INTENT', 82, 'Sarah Chen holds a strategic technical leadership role at Vercel, a prominent Platform-as-a-Service (PaaS) provider focused on frontend development and the creators of Next.js. As Head of Infrastructure, she is likely responsible for the architectural scalability, reliability, and cost-efficiency of the platform''s global edge network, which supports high-profile enterprise clients. This role typically commands significant influence over strategic vendor selection, cloud resource procurement, and DevOps tooling standardization.', '["Infrastructure leadership role at a high-growth Unicornscale tech company implies budget authority and strategic purchasing power","Vercel''s reliance on AWS and multi-cloud strategies creates potential alignment for cloud cost management, security, or observability solutions","The provided email address (villa30kay@gmail.com) is a personal alias, which may indicate a need for data enrichment to secure official contact channels"]', 'Vercel specializes in frontend cloud services, leveraging a global edge network to deliver high-performance application hosting. The company has raised over $250M in funding (Series D) and serves major enterprise brands including Washington Post and Under Armour. The Head of Infrastructure role at such a firm suggests a focus on maintaining high availability (99.99% uptime SLA) and managing complex CI/CD pipelines for millions of deployments monthly.', NULL, 'Vercel''s edge network scaling + infra costs', 'Sarah,

Vercel''s growth to 250M+ in funding and millions of monthly deployments means your edge infrastructure is operating at serious scale. Managing that across AWS while maintaining 99.99% uptime for enterprise clients like Washington Post creates a unique cost-visibility challenge.

I work with infrastructure leaders at similar PaaS platforms who''ve reduced their cloud spend by 15-25% without touching availability—by identifying idle edge capacity and rightsizing reserved commitments. Given Vercel''s multi-cloud strategy, there might be similar opportunities in your environment.

Would a 15-minute call next Thursday work to walk through how this could apply to your edge network?', 88, false, NULL, NULL, false, NULL, NULL, '["LINKEDIN"]', '2026-06-30 04:58:18.596', '2026-06-30 05:28:29.454', '29776f3c-7c86-4cc0-b634-33d081c74567', NULL),
	('cmr06eyg60015pkion8e1pqpl', 'Arianna Huffington', 'arianna@thriveglobal-test.com', '+1 (555) 000-0004', 'Founder & CEO', 'Thrive Global', 'New York, New York', 'linkedin.com/in/ariannahuffington', NULL, NULL, NULL, NULL, NULL, NULL, 'COLD_OUTREACH', 'AI_QUALIFYING', 55, 'Arianna Huffington represents an executive-level, high-value lead as the Founder and CEO of Thrive Global, a company dedicated to ending the stress and burnout epidemic. She possesses significant influence and global recognition, having previously co-founded The Huffington Post, which establishes her as a serial entrepreneur and thought leader in media and wellness. Her organization focuses on behavioral change technology and corporate well-being solutions, targeting large enterprise clients.', '["High authority decision-maker (Founder/CEO)","Strong personal brand visibility and thought leadership","Company focus on B2B enterprise well-being solutions","Likely interest in partnerships that enhance employee productivity or mental health"]', 'Thrive Global partners with major enterprises to deliver behavior change programs, aiming to improve employee performance and well-being. Huffington is a prominent author and speaker, frequently discussing the importance of sleep and unplugging in the corporate world. Her direct involvement suggests that outreach should be highly personalized, referencing specific impact metrics or alignment with the mission of ending burnout.', NULL, NULL, NULL, NULL, false, NULL, NULL, false, NULL, NULL, '["COLD_OUTREACH"]', '2026-06-30 04:58:28.71', '2026-06-30 05:04:36.816', '29776f3c-7c86-4cc0-b634-33d081c74567', NULL),
	('cmr06evi8000npkionu7bhtfp', 'Bill Gates', 'villa22kay@gmail.com', '+1 (555) 000-0002', 'Co-Chair', 'Bill & Melinda Gates Foundation', 'Seattle, Washington', 'linkedin.com/in/williamhgates', NULL, NULL, NULL, NULL, NULL, NULL, 'WEB_FORM', 'CLOSED_LOST', 35, 'Bill Gates serves as Co-Chair of the Bill & Melinda Gates Foundation, one of the world''s largest private philanthropic organizations with an endowment exceeding $50 billion. As a co-founder of Microsoft and a globally recognized technologist, he brings deep technical expertise and strategic influence to the foundation''s initiatives in global health, education, and climate change. The organization functions as a massive grant-maker, heavily investing in vaccine development, agricultural innovation, and U.S. education reform. Gates personally drives strategic priorities around climate innovation (Breakthrough Energy) and pandemic preparedness, often partnering with governments and private sector entities to scale solutions.', '["Strategic interest in climate technology and clean energy innovations through Breakthrough Energy Ventures","Heavy investment in global health initiatives, specifically vaccine development and pandemic preparedness","Focus on educational equity and U.S. education policy reform","Active partnership model with NGOs, governments, and private sector to achieve philanthropic goals","Interest in AI and technology applications for solving humanitarian challenges"]', 'As one of the most influential philanthropists globally, Gates operates at the highest levels of strategic decision-making. The foundation recently committed billions to global health and climate causes, making it a prime target for solutions aligned with UN Sustainable Development Goals (SDGs). Key partnerships include Gavi (Vaccine Alliance), the Global Fund, and various biotech research institutions. The organization has increasingly focused on diversity, equity, and inclusion in its grant-making. Gates’ public speaking and writing emphasize the role of innovation and technology in solving complex global problems.', NULL, 'Breakthrough Energy''s scaling partnerships', 'Bill,

I''ve followed how Breakthrough Energy Ventures has evolved from early investments in Commonwealth Fusion and QuantumScape to building out a full ecosystem for commercializing climate tech. The partnership model you''ve built there is genuinely different from traditional philanthropy.

We work with foundations and climate-focused organizations navigating the gap between grant funding and commercial scale—specifically around structuring partnerships that attract private capital without mission drift.

Would a 15-minute call next Thursday work to share what we''ve learned from similar initiatives?', 88, false, NULL, '2026-07-01 14:03:12.088', true, '2026-07-01 13:57:43.396', NULL, '["WEB_FORM"]', '2026-06-30 04:58:24.896', '2026-07-01 14:03:12.092', '29776f3c-7c86-4cc0-b634-33d081c74567', NULL),
	('cmr06eufk000jpkiopuyta78i', 'Satya Nadella', 'satya@microsoft-test.com', '+1 (555) 000-0001', 'CEO', 'Microsoft', 'Redmond, Washington', 'linkedin.com/in/satyanadella', NULL, NULL, NULL, NULL, NULL, NULL, 'LINKEDIN', 'CLOSED_WON', 45, 'Satya Nadella is the Chairman and CEO of Microsoft, a global technology leader, where he has orchestrated a massive strategic pivot towards cloud computing and AI integration. Since taking the helm in 2014, he has been instrumental in scaling the Azure cloud platform and recently launched a major partnership with OpenAI to integrate generative AI across the product stack. His leadership philosophy centers on a ''growth mindset,'' cultural transformation, and sustainable technology innovation. This lead represents a top-tier executive decision-maker with direct authority over global strategic investments and partnerships.', '["Direct authority over strategic initiatives, particularly in AI and cloud infrastructure","Published author (''Hit Refresh'') focusing on leadership and technology future","Active advocate for responsible AI and sustainability initiatives","Recent public focus on AI adoption in enterprise and developer tools"]', 'As of 2024, Nadella oversees a market cap exceeding $3 trillion, making Microsoft one of the world''s most valuable companies. Key strategic priorities include the expansion of Microsoft Cloud (Azure), integration of Copilot AI tools across the Office 365 ecosystem, and aggressive growth through acquisitions (e.g., Activision Blizzard, LinkedIn, GitHub). He serves on the board of directors and is a frequent keynote speaker at industry events like Microsoft Build and the World Economic Forum. Note: The provided email domain ''microsoft-test.com'' appears to be a testing or non-standard domain, which warrants verification before outreach.', NULL, NULL, NULL, NULL, false, 5000, '2026-07-01 20:29:22.283', false, NULL, NULL, '["LINKEDIN"]', '2026-06-30 04:58:23.504', '2026-07-01 20:29:22.287', '29776f3c-7c86-4cc0-b634-33d081c74567', NULL);


--
-- Data for Name: agent_actions; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."agent_actions" ("id", "agentType", "action", "status", "input", "output", "startedAt", "completedAt", "leadId") VALUES
	('cmr06eqar0003pkio2rzg1plc', 'WEB_SCRAPER', 'ENRICHMENT_TRIGGERED', 'PENDING', NULL, NULL, '2026-06-30 04:58:18.147', NULL, 'cmr06epoi0001pkiog5q1lg3q'),
	('cmr06er7k0009pkio333q1wm2', 'WEB_SCRAPER', 'ENRICHMENT_TRIGGERED', 'PENDING', NULL, NULL, '2026-06-30 04:58:19.328', NULL, 'cmr06eqn80005pkios2a2jixc'),
	('cmr06euza000lpkiog4kavbdx', 'WEB_SCRAPER', 'ENRICHMENT_TRIGGERED', 'PENDING', NULL, NULL, '2026-06-30 04:58:24.214', NULL, 'cmr06eufk000jpkiopuyta78i'),
	('cmr06ew1i000rpkioh754436x', 'WEB_SCRAPER', 'ENRICHMENT_TRIGGERED', 'PENDING', NULL, NULL, '2026-06-30 04:58:25.59', NULL, 'cmr06evi8000npkionu7bhtfp'),
	('cmr06ex7f000zpkiookd5m4oa', 'WEB_SCRAPER', 'ENRICHMENT_TRIGGERED', 'PENDING', NULL, NULL, '2026-06-30 04:58:27.099', NULL, 'cmr06ewnk000vpkioaxjsjjqs'),
	('cmr06eyzs001bpkiow6kk93wk', 'WEB_SCRAPER', 'ENRICHMENT_TRIGGERED', 'PENDING', NULL, NULL, '2026-06-30 04:58:29.416', NULL, 'cmr06eyg60015pkion8e1pqpl'),
	('cmr06f1dz001jpkioiiw195sb', 'WEB_SCRAPER', 'ENRICHMENT_TRIGGERED', 'PENDING', NULL, NULL, '2026-06-30 04:58:32.519', NULL, 'cmr06f0n6001fpkiok7pqgkns'),
	('action-1782834880711', 'OUTREACH_DRAFTER', 'OUTREACH_DRAFT', 'COMPLETED', '{"name":"Kamarudeen Balogun","company":"CodeFlowX","title":"AI Automation Specialist & Developer","contextSummary":"Kamarudeen Balogun is a technical practitioner operating at the intersection of AI and automation, likely serving as a key principal or early-stage founder at CodeFlowX. His dual title indicates he possesses both the strategic vision to architect automation workflows and the coding skills to implement them, suggesting a ''builder'' profile that values technical capability over pure management. The use of a personal Gmail address for professional contact implies he may be operating as a solopreneur, consultant, or is in the early stages of building his agency, which often signals high agility but limited administrative infrastructure.","signals":["Uses personal email (gmail.com) for business contact, suggesting an early-stage venture or consultancy model.","Title combines ''Specialist'' and ''Developer'', indicating a technical ''doer'' profile capable of hands-on implementation.","Company name ''CodeFlowX'' follows common naming conventions for boutique automation agencies or SaaS tools.","Likely a high-intent buyer for developer tools, AI APIs, and automation education resources."]}', '{"subject":"CodeFlowX: scaling automation delivery","body":"Kamarudeen, your dual role as AI Automation Specialist and Developer at CodeFlowX caught my attention—it''s clear you''re hands-on with both architecting and building automation solutions.\n\nThat builder profile is valuable, but it also means your ability to take on new clients is directly capped by your personal bandwidth. I work with technical founders like yourself who''ve hit that ceiling and need ways to accelerate implementation without compromising quality.\n\nWould a 15-minute call next Tuesday work to walk through how others in your position have scaled their automation delivery?","confidence":82}', '2026-06-30 15:54:40.724', '2026-06-30 15:55:00.188', 'cmr06epoi0001pkiog5q1lg3q'),
	('action-1782913903341', 'OUTREACH_DRAFTER', 'OUTREACH_DRAFT', 'COMPLETED', '{"name":"Bill Gates","company":"Bill & Melinda Gates Foundation","title":"Co-Chair","contextSummary":"Bill Gates serves as Co-Chair of the Bill & Melinda Gates Foundation, one of the world''s largest private philanthropic organizations with an endowment exceeding $50 billion. As a co-founder of Microsoft and a globally recognized technologist, he brings deep technical expertise and strategic influence to the foundation''s initiatives in global health, education, and climate change. The organization functions as a massive grant-maker, heavily investing in vaccine development, agricultural innovation, and U.S. education reform. Gates personally drives strategic priorities around climate innovation (Breakthrough Energy) and pandemic preparedness, often partnering with governments and private sector entities to scale solutions.","signals":["Strategic interest in climate technology and clean energy innovations through Breakthrough Energy Ventures","Heavy investment in global health initiatives, specifically vaccine development and pandemic preparedness","Focus on educational equity and U.S. education policy reform","Active partnership model with NGOs, governments, and private sector to achieve philanthropic goals","Interest in AI and technology applications for solving humanitarian challenges"]}', '{"subject":"Breakthrough Energy''s scaling partnerships","body":"Bill,\n\nI''ve followed how Breakthrough Energy Ventures has evolved from early investments in Commonwealth Fusion and QuantumScape to building out a full ecosystem for commercializing climate tech. The partnership model you''ve built there is genuinely different from traditional philanthropy.\n\nWe work with foundations and climate-focused organizations navigating the gap between grant funding and commercial scale—specifically around structuring partnerships that attract private capital without mission drift.\n\nWould a 15-minute call next Thursday work to share what we''ve learned from similar initiatives?","confidence":88}', '2026-07-01 13:51:43.345', '2026-07-01 13:51:49.862', 'cmr06evi8000npkionu7bhtfp');


--
-- Data for Name: agent_configs; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."agent_configs" ("id", "agentType", "enabled", "autoRun", "lastRunAt", "runCount", "updatedAt", "organizationId") VALUES
	('cmqzfn4kf0002pkegy8hakr51', 'OUTREACH_DRAFTER', false, false, '2026-06-29 16:29:05.451', 2, '2026-06-29 16:29:30.817', '9aa9071a-588b-4464-90ec-015068f3f938'),
	('cmqzfmvo80001pkeg9vvbqobf', 'INTENT_SCORER', false, false, '2026-06-29 16:28:53.733', 2, '2026-06-29 16:29:34.701', '9aa9071a-588b-4464-90ec-015068f3f938'),
	('cmqzfmi5h0000pkeg98iwbw5a', 'WEB_SCRAPER', false, false, '2026-06-29 16:28:35.97', 2, '2026-06-29 16:29:40.072', '9aa9071a-588b-4464-90ec-015068f3f938'),
	('cmr379o590002pkms7rck46kx', 'WEBSITE_BUILDER', true, false, '2026-07-02 07:45:44.103', 2, '2026-07-02 07:45:44.107', '29776f3c-7c86-4cc0-b634-33d081c74567');


--
-- Data for Name: app_settings; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."app_settings" ("id", "key", "value", "updatedAt", "organizationId") VALUES
	('ae9a3def-7c8f-45f6-8730-2fd88eed2bc3', 'name', 'Test User', '2026-06-29 19:37:32.989', '29776f3c-7c86-4cc0-b634-33d081c74567'),
	('b1b9b721-17b9-4ff5-854e-4dabc4ae059d', 'email', 'villa30kay@gmail.com', '2026-06-29 19:37:32.989', '29776f3c-7c86-4cc0-b634-33d081c74567'),
	('bf04fffa-0c42-4415-94a3-a8382032c8e6', 'company', 'Tester', '2026-06-29 19:37:32.989', '29776f3c-7c86-4cc0-b634-33d081c74567'),
	('61e9f2d4-e92a-48b0-8243-5dea906e562b', 'role', 'owner', '2026-06-29 19:37:32.989', '29776f3c-7c86-4cc0-b634-33d081c74567'),
	('052d68ed-a31b-46c9-abb8-ca1d5019a46e', 'webhookSecret', '3a6bc8bf1bea40bd9c0076bb997812a4', '2026-06-29 19:37:32.989', '29776f3c-7c86-4cc0-b634-33d081c74567'),
	('cmr2107b00000pkxg3e7ssqy8', 'auto_process', 'false', '2026-07-01 12:02:49.261', NULL),
	('2197114c-96f5-4b38-8c86-223b629a4d0a', 'name', 'Kamarudeen Balogun', '2026-07-01 14:54:38.436', '446bd955-0b77-47d9-b50b-1a3274791793'),
	('ac14b932-09ab-4f42-a32b-72a17797ef25', 'email', 'codeflowx1@gmail.com', '2026-07-01 14:54:38.436', '446bd955-0b77-47d9-b50b-1a3274791793'),
	('ecb90260-bdac-4052-81a9-1396b3c6f534', 'company', 'CodeFlowX', '2026-07-01 14:54:38.436', '446bd955-0b77-47d9-b50b-1a3274791793'),
	('5e9f43bc-59ce-4851-9850-af1e32283ab2', 'role', 'owner', '2026-07-01 14:54:38.436', '446bd955-0b77-47d9-b50b-1a3274791793'),
	('8103ab26-11f3-4204-b62b-dd3c73c29ae1', 'webhookSecret', 'ae1bbb4647954ab8b300a45c5d4d394e', '2026-07-01 14:54:38.436', '446bd955-0b77-47d9-b50b-1a3274791793');


--
-- Data for Name: duplicate_leads; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: email_accounts; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."email_accounts" ("id", "email", "provider", "smtpHost", "smtpPort", "smtpUser", "smtpPass", "imapHost", "imapPort", "imapUser", "imapPass", "isActive", "isDefault", "dailyLimit", "emailsSentToday", "lastResetAt", "createdAt", "updatedAt", "organizationId", "oauthToken", "oauthRefreshToken", "oauthTokenExpiry") VALUES
	('cmr16kaz70000pkksfce8lii8', 'affiliatetoolspro@gmail.com', 'gmail_oauth', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, true, false, 500, 1, '2026-06-30 21:50:24.399', '2026-06-30 21:50:24.399', '2026-07-02 01:18:35.451', '29776f3c-7c86-4cc0-b634-33d081c74567', '92d52ce803d62dfdbde76559eab08940:f7ebc4884585cf38d7f8a3718bbf1e8c2691b85b79c339be7f8b3d52990d0b2124ea981cd19a8f6cec9107772ed5220ba208856ef192668dda6da963c428f9c277cf04ab46a9d394938dbb5dde9fdcf885fb19775b6248833188790594de7e6636cf6c2207a024eba14afc0f293d38a0ba7621d41ce48ed4ddae95b6c1a65b2e1206ac739d4fdb42bfeeb19be00d6be7614143185e83faf9b1657a5cc9276bb19a06733c018204b31e767af54a7b22e49c451f15fb23fd6f78aef882792c26b3e2ad27bc3ac6f3dc476ca29e194125506fdf88090eca6ff451bc7c3d2d9c8dfd54715f4916eebb3cf735c1be2fc25c033c043ba45b4aa09c8e2031544e8674a8', '9ff0911bb17aca4f8874ec3e7d5f4186:d6a4a7e73dbf1e0a3cf2d88c29191bdfdd8a7a9310faf00f07f9833eff4bcdbe71914757a2be73e1d7a80784bfa52ed48a6b6ee87301ef935a90122b2d6679b9a107ffd71de4349ccf85b284e2d2229790beb79f264df629486250afc743de79d95dd09804394dc9f4d44d187131ec0f', '2026-07-02 02:18:35.445'),
	('cmr2xn3gt0000pkiokcvbljwi', 'kayb32851@gmail.com', 'gmail_oauth', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, true, false, 500, 2, '2026-07-02 03:16:10.442', '2026-07-02 03:16:10.442', '2026-07-02 13:22:47.855', '29776f3c-7c86-4cc0-b634-33d081c74567', 'c203cc2593d610ee84783d08956aaf61:72be264867b1404c9694bd8283481d1621931f056e6fd56acf3bc5b631d7e5f8c01b20910d991cc9d6b9fbe5015976465c870a55ea7aa8eb36a5c1b73572a9adc655b5f5b874bfb8bcdef87337506c8ba5dbdc74bccc2ddd4859e564752e1d6ca045a5b5d1b6905445ea26d7de1e6c9adf66542b8f3b449252c66f0cd8dba913ed93e88acf248faf84e968f9e0838a88461fbebc7c1a8bf7ebc814c7da6cf6310b657018ef5420065bc7f098305bf4a492d6fd06349e23dc1e3e390d81ae7016ad52f9fce3a6f3dc974a88d18133f104c9a10e7b9858567d0685b8691e05077ac82394387e7a822e2f3d9a9879c74d329c55ec3448c39e0f2aa45416b74c934c', '6e0ac3ed02e6fd03da6e0351efabfc6c:3dacc9ca43a807a5c336cbd5b9953c5a2f65b5e8f51319891bb599a77b7b176646f757ef4981afbc143113f01a286be38c6e968dad7ee0ee154385e93d84580e619402a8d60a3782c53cb83a84c85b6f0aa33a04b75e87993d54ae148f1a24dd6cbac148ad9378ba4281a9363927a7c1', '2026-07-02 14:22:47.845');


--
-- Data for Name: email_sequences; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."email_sequences" ("id", "leadId", "status", "sendMode", "templateStyle", "intervalValue", "intervalUnit", "emailAccountId", "senderName", "senderTitle", "senderCompany", "createdAt", "updatedAt", "organizationId") VALUES
	('cmr0twg7e0002pkog8ui894x8', 'cmr06epoi0001pkiog5q1lg3q', 'completed', 'automated', 'bold', 0, 'days', 'cmqzmn8oa0000pkh0p2d66xmv', 'User', 'Sales Representative', 'Company', '2026-06-30 15:55:56.042', '2026-06-30 16:38:18.836', '29776f3c-7c86-4cc0-b634-33d081c74567'),
	('cmr0ysso70006pkh4k9z968jj', 'cmr06evi8000npkionu7bhtfp', 'completed', 'automated', 'friendly', 5, 'minutes', 'cmqzmn8oa0000pkh0p2d66xmv', 'User', 'Sales Representative', 'Company', '2026-06-30 18:13:03.654', '2026-06-30 18:24:26.673', '29776f3c-7c86-4cc0-b634-33d081c74567'),
	('cmr2z4deh0005pkio1pqku9ve', 'cmr06ewnk000vpkioaxjsjjqs', 'active', 'automated', 'friendly', 5, 'minutes', 'cmr2xn3gt0000pkiokcvbljwi', 'mathew', 'ceo', 'skrill', '2026-07-02 03:57:36.088', '2026-07-02 04:04:09.418', '29776f3c-7c86-4cc0-b634-33d081c74567');


--
-- Data for Name: sequence_emails; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."sequence_emails" ("id", "sequenceId", "step", "subject", "body", "htmlBody", "status", "intervalValue", "intervalUnit", "scheduledAt", "sentAt", "trackingId", "createdAt") VALUES
	('cmr0ukc350001pkiw3al9pf2l', 'cmr0twg7e0002pkog8ui894x8', 1, 'Automation tooling for CodeFlowX', 'Hi Kamarudeen,

I came across your work at CodeFlowX and noticed your dual focus as both an AI Automation Specialist and hands-on developer. That combination of strategic architecture and implementation capability is increasingly rare.

Building automation workflows while staying close to the code puts you in a strong position to evaluate tools that genuinely improve developer velocity versus those that just add overhead.

If you''re open to it, I''d welcome a brief conversation about what''s currently working (or not) in your automation stack. No pitch—just curious about your perspective.

Best,
User
Sales Representative at Company', NULL, 'sent', 0, 'days', '2026-06-30 16:14:30.438', '2026-06-30 16:36:49.199', NULL, '2026-06-30 16:14:30.449'),
	('cmr0ysso80007pkh46mx4cndr', 'cmr0ysso70006pkh4k9z968jj', 1, 'Partnership approach for climate & health', 'Hi Bill,

I''ve followed the Gates Foundation''s work for years, particularly how Breakthrough Energy Ventures structures investments to de-risk early-stage climate innovation. The partnership model you''ve built with governments and private sector is impressive.

Our organization helps philanthropic entities scale high-impact initiatives through strategic technology partnerships. Given your focus on climate innovation and pandemic preparedness, I believe there''s potential alignment worth exploring.

Would you be open to a brief call to share what''s top of mind for your team this year? I''d welcome the chance to learn more about your current priorities.

Best,
User
Sales Representative at Company', NULL, 'sent', 0, 'minutes', '2026-06-30 18:13:03.637', '2026-06-30 18:13:42.72', NULL, '2026-06-30 18:13:03.654'),
	('cmr0ukcq70003pkiwp2kle5bl', 'cmr0twg7e0002pkog8ui894x8', 2, 'Re: Automation tooling for CodeFlowX', 'Hi Kamarudeen,

Following up on my earlier note.

One pattern we''ve seen with technical founders building AI automation practices: the biggest friction point often isn''t the core implementation—it''s the handoff and documentation overhead that slows down delivery cycles.

A few folks in similar roles have cut their client onboarding time significantly by standardizing their workflow templates early. Happy to share what''s worked if useful.

Would any of this be relevant to what you''re building?

Best,
User
Sales Representative at Company', NULL, 'sent', 0, 'days', '2026-06-30 16:36:50.75', '2026-06-30 16:37:13.69', NULL, '2026-06-30 16:14:31.279'),
	('cmr0ukdcb0005pkiwrnxneoys', 'cmr0twg7e0002pkog8ui894x8', 3, 'Closing the loop', 'Hi Kamarudeen,

I''ll keep this brief—sounds like now might not be the right time.

I''ll leave you to focus on building out CodeFlowX. If your needs shift down the road—whether that''s tooling, integrations, or just swapping notes on the automation space—feel free to reach out.

Wishing you continued success with the work.

Best,
User
Sales Representative at Company', NULL, 'sent', 0, 'days', '2026-06-30 16:37:09.322', '2026-06-30 16:38:17.144', NULL, '2026-06-30 16:14:32.075'),
	('cmr2z4deh0007pkiohnwzv1tl', 'cmr2z4deh0005pkio1pqku9ve', 2, 'Quick insight on global payouts', 'Hi Richard,

Following up on my earlier note. One thing we''ve seen with large conglomerates: many are overpaying for FX and slow settlement without realizing it''s even a problem worth solving.

A partner in the travel sector recently consolidated their payment rails through us and cut transfer costs by 60% while settling funds same-day across 40 countries. It wasn''t a technical overhaul—just a smarter approach to how money moves.

I''m not asking for a meeting. But if Virgin ever evaluates its financial infrastructure, I''d be happy to send over a brief breakdown of what similar organizations have done.

Best,
Mathew', NULL, 'ready', 1, 'days', '2026-07-03 04:04:17.565', NULL, NULL, '2026-07-02 03:57:36.088'),
	('cmr0ysso80008pkh4hdscu0p9', 'cmr0ysso70006pkh4k9z968jj', 2, 'Quick insight on scaling impact', 'Hi Bill,

I wanted to follow up on my earlier note.

One thing I''ve seen resonate with leaders in your space: organizations that formalize their partnership frameworks often see faster deployment of solutions—particularly in global health and climate tech where speed matters.

We recently supported a foundation in accelerating their vaccine distribution partnerships, cutting deployment timelines by 40% through better cross-sector coordination.

If this is relevant, I''d be happy to share what we learned. No pressure—just thought it might be useful.

Best,
User
Sales Representative at Company', NULL, 'sent', 5, 'minutes', '2026-06-30 18:18:44.199', '2026-06-30 18:19:26.94', NULL, '2026-06-30 18:13:03.654'),
	('cmr0ysso80009pkh4kepkaa4s', 'cmr0ysso70006pkh4k9z968jj', 3, 'Closing the loop', 'Hi Bill,

I''ll keep this brief and respect your time.

I haven''t heard back, so I assume this isn''t a priority right now. That''s completely understandable given the scope of your work.

I''ll step back for now, but please don''t hesitate to reach out if strategic partnerships or scaling solutions ever become relevant. I''d be glad to reconnect.

Wishing you continued success with the foundation''s mission.

Best,
User
Sales Representative at Company', NULL, 'sent', 5, 'minutes', '2026-06-30 18:24:17.583', '2026-06-30 18:24:24.604', NULL, '2026-06-30 18:13:03.654'),
	('cmr2z4dei0008pkiot7xrv1m6', 'cmr2z4deh0005pkio1pqku9ve', 3, 'Closing the loop', 'Hi Richard,

I''ll keep this brief. I reached out because I believe Skrill could add value to Virgin''s operations, but I don''t want to be another noise in your inbox.

I''ll step back for now, but feel free to bookmark this for whenever global payments becomes a priority. The door is always open.

Wishing you continued success with Virgin Galactic and everything ahead.

Cheers,
Mathew, CEO at Skrill', NULL, 'draft', 1, 'days', '2026-07-04 03:57:36.075', NULL, NULL, '2026-07-02 03:57:36.088'),
	('cmr2z4deh0006pkiol0qv0b25', 'cmr2z4deh0005pkio1pqku9ve', 1, 'Disruption in financial services', 'Hi Richard,

Your philosophy of taking on established industries and doing things differently has always resonated—whether it''s airlines, mobile, or space travel. At Skrill, we''ve taken a similar path in reimagining how businesses move money across borders.

Given Virgin''s footprint across 400+ companies, I imagine there are inefficiencies in how funds flow between entities and regions. We''ve helped global brands reduce transfer costs and settlement times significantly.

If cross-border payments ever come up in your strategic conversations, I''d welcome the chance to share what''s working for other conglomerates. No pitch—just an open door.

Best,
Mathew, CEO at Skrill', NULL, 'sent', 0, 'days', '2026-07-02 03:57:36.075', '2026-07-02 04:04:16.083', NULL, '2026-07-02 03:57:36.088');


--
-- Data for Name: email_replies; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: events; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."events" ("id", "type", "title", "data", "createdAt", "leadId") VALUES
	('cmr06eqvh0007pkiodk2sw15w', 'WEBHOOK_RECEIVED', 'New lead via Web Form: Kamarudeen Balogun', '{"source":"WEB_FORM","rawPayload":{"name":"Kamarudeen Balogun","email":"balogunkamarudeen.a@gmail.com","phone":"+1 (555) 123-4567","title":"AI Automation Specialist & Developer","source":"WEB_FORM","company":"CodeFlowX","linkedin":"linkedin.com/in/kamarudeen-balogun","location":"Remote"}}', '2026-06-30 04:58:18.893', 'cmr06epoi0001pkiog5q1lg3q'),
	('cmr06erqy000bpkio9nr2tfel', 'WEBHOOK_RECEIVED', 'New lead via LINKEDIN: Sarah Chen', '{"source":"LINKEDIN","rawPayload":{"name":"Sarah Chen","email":"villa30kay@gmail.com","phone":"+1 (415) 555-0198","title":"Head of Infrastructure","source":"LINKEDIN","company":"Vercel","linkedin":"linkedin.com/in/sarahchen-vercel","location":"San Francisco, CA"}}', '2026-06-30 04:58:20.026', 'cmr06eqn80005pkios2a2jixc'),
	('cmr06evip000ppkioe672melf', 'WEBHOOK_RECEIVED', 'New lead via LINKEDIN: Satya Nadella', '{"source":"LINKEDIN","rawPayload":{"name":"Satya Nadella","email":"satya@microsoft-test.com","phone":"+1 (555) 000-0001","title":"CEO","source":"LINKEDIN","company":"Microsoft","linkedin":"linkedin.com/in/satyanadella","location":"Redmond, Washington"}}', '2026-06-30 04:58:24.913', 'cmr06eufk000jpkiopuyta78i'),
	('cmr06ex2o000xpkio01j6jvad', 'WEBHOOK_RECEIVED', 'New lead via Web Form: Bill Gates', '{"source":"WEB_FORM","rawPayload":{"name":"Bill Gates","email":"bill@gatesfoundation-test.com","phone":"+1 (555) 000-0002","title":"Co-Chair","source":"WEB_FORM","company":"Bill & Melinda Gates Foundation","linkedin":"linkedin.com/in/williamhgates","location":"Seattle, Washington"}}', '2026-06-30 04:58:26.928', 'cmr06evi8000npkionu7bhtfp'),
	('cmr06exrf0011pkiouhgknxu7', 'WEBHOOK_RECEIVED', 'New lead via CONFERENCE: Richard Branson', '{"source":"CONFERENCE","rawPayload":{"name":"Richard Branson","email":"richard@virgin-test.com","phone":"+1 (555) 000-0003","title":"Founder","source":"CONFERENCE","company":"Virgin Group","linkedin":"linkedin.com/in/rbranson","location":"London, UK"}}', '2026-06-30 04:58:27.82', 'cmr06ewnk000vpkioaxjsjjqs'),
	('cmr06ezle001dpkiondyx9hkv', 'WEBHOOK_RECEIVED', 'New lead via COLD_OUTREACH: Arianna Huffington', '{"source":"COLD_OUTREACH","rawPayload":{"name":"Arianna Huffington","email":"arianna@thriveglobal-test.com","phone":"+1 (555) 000-0004","title":"Founder & CEO","source":"COLD_OUTREACH","company":"Thrive Global","linkedin":"linkedin.com/in/ariannahuffington","location":"New York, New York"}}', '2026-06-30 04:58:30.194', 'cmr06eyg60015pkion8e1pqpl'),
	('cmr06f1y9001lpkior520r0el', 'WEBHOOK_RECEIVED', 'New lead via REFERRAL: Marc Benioff', '{"source":"REFERRAL","rawPayload":{"name":"Marc Benioff","email":"marc@salesforce-test.com","phone":"+1 (555) 000-0005","title":"Chair & CEO","source":"REFERRAL","company":"Salesforce","linkedin":"linkedin.com/in/marcbenioff","location":"San Francisco, California"}}', '2026-06-30 04:58:33.249', 'cmr06f0n6001fpkiok7pqgkns'),
	('cmr0tvaf10001pkogs6664652', 'OUTREACH_DRAFTED', 'Outreach drafted for Kamarudeen Balogun (82% confidence)', '{"subject":"CodeFlowX: scaling automation delivery","body":"Kamarudeen, your dual role as AI Automation Specialist and Developer at CodeFlowX caught my attention—it''s clear you''re hands-on with both architecting and building automation solutions.\n\nThat builder profile is valuable, but it also means your ability to take on new clients is directly capped by your personal bandwidth. I work with technical founders like yourself who''ve hit that ceiling and need ways to accelerate implementation without compromising quality.\n\nWould a 15-minute call next Tuesday work to walk through how others in your position have scaled their automation delivery?","confidence":82}', '2026-06-30 15:55:01.87', 'cmr06epoi0001pkiog5q1lg3q'),
	('cmr0umuge0007pkiwv5lly3wu', 'email_sent', 'Email sent to balogunkamarudeen.a@gmail.com', '{"subject":"CodeFlowX: scaling automation delivery","messageId":"<bc32deae-ad2c-f45f-f31a-32c28d12441b@gmail.com>","trackingId":"trk_1782836177851_2eksu6ejx"}', '2026-06-30 16:16:27.566', 'cmr06epoi0001pkiog5q1lg3q'),
	('cmr0vd0g50001pk44669no8xe', 'email_sent', 'Email sent to balogunkamarudeen.a@gmail.com', '{"subject":"Automation tooling for CodeFlowX","messageId":"<ada1001e-d6e0-2895-f0ec-107e5a045677@gmail.com>","sequenceId":"cmr0twg7e0002pkog8ui894x8","trackingId":"trk_1782837402561_3ed17gnl5"}', '2026-06-30 16:36:48.242', 'cmr06epoi0001pkiog5q1lg3q'),
	('cmr0vdkkn0003pk446o1x7cgg', 'email_sent', 'Email sent to balogunkamarudeen.a@gmail.com', '{"subject":"Re: Automation tooling for CodeFlowX","messageId":"<aa1bf1d2-684f-b311-f8e7-819ae994f3c5@gmail.com>","sequenceId":"cmr0twg7e0002pkog8ui894x8","trackingId":"trk_1782837430237_5p2f1pvee"}', '2026-06-30 16:37:14.471', 'cmr06epoi0001pkiog5q1lg3q'),
	('cmr0vexmp0005pk44by45rnwo', 'email_sent', 'Email sent to balogunkamarudeen.a@gmail.com', '{"subject":"Closing the loop","messageId":"<97ce08bb-8f76-7434-dc09-1c7b61efece1@gmail.com>","sequenceId":"cmr0twg7e0002pkog8ui894x8","trackingId":"trk_1782837490170_vi2ejgjll"}', '2026-06-30 16:38:18.049', 'cmr06epoi0001pkiog5q1lg3q'),
	('cmr0x9wv00001pkh4ulltmay5', 'LEAD_LOST', 'Lead closed as LOST: Kamarudeen Balogun', '{"outcome":"lost","earnings":0}', '2026-06-30 17:30:23.003', 'cmr06epoi0001pkiog5q1lg3q'),
	('cmr0yozqf0003pkh49pu706cz', 'LEAD_UPDATED', 'Lead updated: Bill Gates', '{"title":"Co-Chair","phone":"+1 (555) 000-0002","email":"villa22kay@gmail.com","company":"Bill & Melinda Gates Foundation","location":"Seattle, Washington","linkedin":"linkedin.com/in/williamhgates","companySize":"","revenue":"","industry":"","bio":"","notes":"","interests":"","companyWebsite":""}', '2026-06-30 18:10:06.172', 'cmr06evi8000npkionu7bhtfp'),
	('cmr0yro810005pkh4wiy9sl1w', 'LEAD_UPDATED', 'Lead updated: Bill Gates', '{"pipelineStage":"READY_FOR_HUMAN"}', '2026-06-30 18:12:11.081', 'cmr06evi8000npkionu7bhtfp'),
	('cmr0ytm95000bpkh4xoweor2i', 'email_sent', 'Email sent to villa22kay@gmail.com', '{"subject":"Partnership approach for climate & health","messageId":"<e44ecc39-216a-a1d8-61ef-21893d12306b@gmail.com>","sequenceId":"cmr0ysso70006pkh4k9z968jj","trackingId":"trk_1782843213077_zu7yaaoh1"}', '2026-06-30 18:13:41.993', 'cmr06evi8000npkionu7bhtfp'),
	('cmr0z111z000dpkh4qeq2od44', 'email_sent', 'Email sent to villa22kay@gmail.com', '{"subject":"Quick insight on scaling impact","messageId":"<2316f224-74a4-6a35-dcac-c75ccaa499a7@gmail.com>","sequenceId":"cmr0ysso70006pkh4k9z968jj","trackingId":"trk_1782843559023_ftsqwjtv2"}', '2026-06-30 18:19:27.767', 'cmr06evi8000npkionu7bhtfp'),
	('cmr0z7etw000fpkh459h683b9', 'email_sent', 'Email sent to villa22kay@gmail.com', '{"subject":"Closing the loop","messageId":"<8b99a3e0-fa88-d3ca-ddf7-897347f875fe@gmail.com>","sequenceId":"cmr0ysso70006pkh4k9z968jj","trackingId":"trk_1782843860762_1sws1eepg"}', '2026-06-30 18:24:25.556', 'cmr06evi8000npkionu7bhtfp'),
	('cmr1yaifa0001pk1so38m4x67', 'LEAD_UPDATED', 'Lead updated: Kamarudeen Balogun', '{"pipelineStage":"INBOUND"}', '2026-07-01 10:46:36.4', 'cmr06epoi0001pkiog5q1lg3q'),
	('cmr24wpzg0003pkew0xnz45m2', 'OUTREACH_DRAFTED', 'Outreach drafted for Bill Gates (88% confidence)', '{"subject":"Breakthrough Energy''s scaling partnerships","body":"Bill,\n\nI''ve followed how Breakthrough Energy Ventures has evolved from early investments in Commonwealth Fusion and QuantumScape to building out a full ecosystem for commercializing climate tech. The partnership model you''ve built there is genuinely different from traditional philanthropy.\n\nWe work with foundations and climate-focused organizations navigating the gap between grant funding and commercial scale—specifically around structuring partnerships that attract private capital without mission drift.\n\nWould a 15-minute call next Thursday work to share what we''ve learned from similar initiatives?","confidence":88}', '2026-07-01 13:51:50.666', 'cmr06evi8000npkionu7bhtfp'),
	('cmr24xnos0005pkewxesukify', 'email_sent', 'Email sent to villa22kay@gmail.com', '{"subject":"Breakthrough Energy''s scaling partnerships","messageId":"19f1df3eea0c903c","trackingId":"trk_1782913951779_y45axz0nj"}', '2026-07-01 13:52:34.348', 'cmr06evi8000npkionu7bhtfp'),
	('cmr25bciy0001pkhonpovh1zg', 'LEAD_LOST', 'Lead closed as LOST: Bill Gates', '{"outcome":"lost","earnings":0}', '2026-07-01 14:03:13.066', 'cmr06evi8000npkionu7bhtfp'),
	('cmr2j3ylh0001pkywpn4d40sx', 'LEAD_WON', 'Lead closed as WON: Satya Nadella ($5000)', '{"outcome":"won","earnings":5000}', '2026-07-01 20:29:23.044', 'cmr06eufk000jpkiopuyta78i'),
	('cmr2yt4vm0002pkiob8cxj2dj', 'email_sent', 'Email sent to balogunkamarudeen.a@gmail.com', '{"subject":"CodeFlowX: scaling automation delivery","messageId":"19f20f1956220ce8","trackingId":"trk_1782964129448_w983hsvo3"}', '2026-07-02 03:48:51.826', 'cmr06epoi0001pkiog5q1lg3q'),
	('cmr2yviyo0004pkio4mbbu1u7', 'LEAD_UPDATED', 'Lead updated: Richard Branson', '{"title":"Founder","phone":"+1 (555) 000-0003","email":"affiliatetoolspro@gmail.com","company":"Virgin Group","location":"London, UK","linkedin":"linkedin.com/in/rbranson","companySize":"","revenue":"","industry":"","bio":"","notes":"","interests":"","companyWebsite":""}', '2026-07-02 03:50:43.392', 'cmr06ewnk000vpkioaxjsjjqs'),
	('cmr2zcwxl000apkiopcf3ertc', 'email_sent', 'Email sent to affiliatetoolspro@gmail.com', '{"subject":"Disruption in financial services","messageId":"19f20ffa66ae6996","sequenceId":"cmr2z4deh0005pkio1pqku9ve","trackingId":"trk_1782965051785_4p1yooaar"}', '2026-07-02 04:04:14.648', 'cmr06ewnk000vpkioaxjsjjqs');


--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."notifications" ("id", "type", "title", "message", "leadId", "data", "read", "createdAt", "organizationId") VALUES
	('cmr06gsll001upkiojqzuxvlx', 'system', 'Lead Enriched', 'Kamarudeen Balogun (CodeFlowX) has been enriched with AI research data.', 'cmr06epoi0001pkiog5q1lg3q', NULL, false, '2026-06-30 04:59:54.441', NULL),
	('cmr06gwfi001xpkioi3kcb3ag', 'system', 'Lead Scored', 'Kamarudeen Balogun (CodeFlowX) scored Low — 42/100.', 'cmr06epoi0001pkiog5q1lg3q', NULL, false, '2026-06-30 04:59:59.406', NULL),
	('cmr06hsyz0020pkiortjhy15n', 'system', 'Lead Enriched', 'Sarah Chen (Vercel) has been enriched with AI research data.', 'cmr06eqn80005pkios2a2jixc', NULL, false, '2026-06-30 05:00:34.281', NULL),
	('cmr06kgb60021pkiooso4e382', 'error', 'Lead Processing Failed', 'Sarah Chen (Vercel) failed after 2 attempts: 
Invalid `__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$prisma$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["prisma"].lead.update()` invocation in
D:\leadflow\leadflowx-app\.next\dev\server\chunks\[root-of-the-server]__0hgjj_n._.js:1508:153

  1505 if (scored.score >= 80) newStage = "HIGH_INTENT";
  1506 else if (scored.score >= 50) newStage = "AI_QUALIFYING";
  1507 else newStage = "INBOUND";
→ 1508 await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$prisma$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["prisma"].lead.update(
Timed out fetching a new connection from the connection pool. More info: http://pris.ly/d/connection-pool (Current connection pool timeout: 10, connection limit: 9)', 'cmr06eqn80005pkios2a2jixc', '{"error":"\nInvalid `__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$prisma$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__[\"prisma\"].lead.update()` invocation in\nD:\\leadflow\\leadflowx-app\\.next\\dev\\server\\chunks\\[root-of-the-server]__0hgjj_n._.js:1508:153\n\n  1505 if (scored.score >= 80) newStage = \"HIGH_INTENT\";\n  1506 else if (scored.score >= 50) newStage = \"AI_QUALIFYING\";\n  1507 else newStage = \"INBOUND\";\n→ 1508 await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$prisma$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__[\"prisma\"].lead.update(\nTimed out fetching a new connection from the connection pool. More info: http://pris.ly/d/connection-pool (Current connection pool timeout: 10, connection limit: 9)"}', false, '2026-06-30 05:02:45.139', NULL),
	('cmr06l3co0024pkioh9kiynkt', 'system', 'Lead Enriched', 'Satya Nadella (Microsoft) has been enriched with AI research data.', 'cmr06eufk000jpkiopuyta78i', NULL, false, '2026-06-30 05:03:15', NULL),
	('cmr06l7fu0025pkio6znr9yee', 'system', 'Lead Scored', 'Satya Nadella (Microsoft) scored Low — 45/100.', 'cmr06eufk000jpkiopuyta78i', NULL, false, '2026-06-30 05:03:20.298', NULL),
	('cmr06lh310026pkioikry9p1m', 'system', 'Lead Enriched', 'Bill Gates (Bill & Melinda Gates Foundation) has been enriched with AI research data.', 'cmr06evi8000npkionu7bhtfp', NULL, false, '2026-06-30 05:03:32.797', NULL),
	('cmr06lshi0027pkiof4n73emj', 'system', 'Lead Scored', 'Bill Gates (Bill & Melinda Gates Foundation) scored Low — 35/100.', 'cmr06evi8000npkionu7bhtfp', NULL, false, '2026-06-30 05:03:47.574', NULL),
	('cmr06m0de0028pkioa70adyy5', 'system', 'Lead Enriched', 'Richard Branson (Virgin Group) has been enriched with AI research data.', 'cmr06ewnk000vpkioaxjsjjqs', NULL, false, '2026-06-30 05:03:57.795', NULL),
	('cmr06m8sy0029pkiof7ki19f4', 'system', 'Lead Scored', 'Richard Branson (Virgin Group) scored Low — 45/100.', 'cmr06ewnk000vpkioaxjsjjqs', NULL, false, '2026-06-30 05:04:08.722', NULL),
	('cmr06mmrt002apkioakxrrf3e', 'system', 'Lead Enriched', 'Arianna Huffington (Thrive Global) has been enriched with AI research data.', 'cmr06eyg60015pkion8e1pqpl', NULL, false, '2026-06-30 05:04:26.826', NULL),
	('cmr06mvsg002bpkio5kbjq283', 'system', 'Lead Scored', 'Arianna Huffington (Thrive Global) scored Warm — 55/100.', 'cmr06eyg60015pkion8e1pqpl', NULL, false, '2026-06-30 05:04:38.512', NULL),
	('cmr06n45b002cpkiot20qlom6', 'system', 'Lead Enriched', 'Marc Benioff (Salesforce) has been enriched with AI research data.', 'cmr06f0n6001fpkiok7pqgkns', NULL, false, '2026-06-30 05:04:49.343', NULL),
	('cmr06n7xz002dpkiovlni5zpx', 'system', 'Lead Scored', 'Marc Benioff (Salesforce) scored Low — 25/100.', 'cmr06f0n6001fpkiok7pqgkns', NULL, false, '2026-06-30 05:04:54.264', NULL),
	('cmr07h84a0000pkmoqldubzq5', 'high_intent', 'High Intent Lead Detected', 'Sarah Chen (Vercel) scored High — 82/100.', 'cmr06eqn80005pkios2a2jixc', NULL, false, '2026-06-30 05:28:14.169', NULL),
	('cmr07hl2k0001pkmo2uvgnpmt', 'system', 'Outreach Draft Ready', 'AI drafted an outreach email for Sarah Chen (Vercel). Ready for review.', 'cmr06eqn80005pkios2a2jixc', NULL, false, '2026-06-30 05:28:30.956', NULL),
	('cmr254d480008pkewz2rjvon8', 'unsubscribe', 'Lead Unsubscribed', 'Bill Gates has unsubscribed from all emails. Review and delete lead if needed.', 'cmr06evi8000npkionu7bhtfp', '{"email":"villa22kay@gmail.com","reason":null}', true, '2026-07-01 13:57:47.232', '29776f3c-7c86-4cc0-b634-33d081c74567');


--
-- Data for Name: process_queue; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."process_queue" ("id", "leadId", "status", "priority", "attempts", "lastError", "enqueuedAt", "startedAt", "completedAt") VALUES
	('cmr06eryt000fpkio97og94j7', 'cmr06epoi0001pkiog5q1lg3q', 'done', 5, 1, NULL, '2026-06-30 04:58:20.309', '2026-06-30 04:59:32.475', '2026-06-30 05:00:00.372'),
	('cmr06ewlq000tpkiootlb40sf', 'cmr06eufk000jpkiopuyta78i', 'done', 5, 1, NULL, '2026-06-30 04:58:26.318', '2026-06-30 05:02:51.837', '2026-06-30 05:03:21.03'),
	('cmr06ey5w0013pkioafitbkmy', 'cmr06evi8000npkionu7bhtfp', 'done', 5, 1, NULL, '2026-06-30 04:58:28.34', '2026-06-30 05:03:22.961', '2026-06-30 05:03:48.734'),
	('cmr06eyv20019pkio0v8jd3t6', 'cmr06ewnk000vpkioaxjsjjqs', 'done', 5, 1, NULL, '2026-06-30 04:58:29.247', '2026-06-30 05:03:50.218', '2026-06-30 05:04:09.503'),
	('cmr06f0sw001hpkio2u9hufjk', 'cmr06eyg60015pkion8e1pqpl', 'done', 5, 1, NULL, '2026-06-30 04:58:31.76', '2026-06-30 05:04:11.268', '2026-06-30 05:04:39.2'),
	('cmr06f3fm001npkio31oad41c', 'cmr06f0n6001fpkiok7pqgkns', 'done', 5, 1, NULL, '2026-06-30 04:58:35.171', '2026-06-30 05:04:40.698', '2026-06-30 05:04:55.033'),
	('cmr06esue000hpkioldo7oow4', 'cmr06eqn80005pkios2a2jixc', 'done', 5, 1, NULL, '2026-06-30 04:58:21.446', '2026-06-30 05:27:59.095', '2026-06-30 05:28:31.695');


--
-- Data for Name: unsubscribes; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."unsubscribes" ("id", "email", "leadId", "reason", "unsubscribedAt", "organizationId") VALUES
	('cmr2548uf0007pkew9dszncau', 'villa22kay@gmail.com', 'cmr06evi8000npkionu7bhtfp', NULL, '2026-07-01 13:57:41.703', NULL);


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."users" ("id", "email", "name", "role", "emailVerified", "avatarUrl", "lastLoginAt", "organizationId", "createdAt", "updatedAt") VALUES
	('11095746-cd3b-4fd1-8f86-9a8ab61b8d4b', 'villa22kay@gmail.com', 'Alex Smith', 'owner', false, NULL, NULL, '57aa7224-b7a2-4271-9ead-125cab30fdab', '2026-06-29 12:56:51.102', '2026-06-29 12:56:51.102'),
	('35fdc755-0e07-4e35-97ec-0a5f7cd4a056', 'mide85356@gmail.com', 'Yuno Ress', 'owner', false, NULL, NULL, 'e79408b1-c68f-43e8-990b-3dcf58f1e7c2', '2026-06-29 15:31:49.035', '2026-06-29 15:31:49.035'),
	('468ddf02-ea34-4047-82c8-ecc450210fbe', 'kayb32851@gmail.com', 'test user', 'owner', false, NULL, NULL, '2584a0c0-c589-4ae0-8263-2347268b2e71', '2026-06-29 17:06:33.694', '2026-06-29 17:06:33.694'),
	('2b80aedc-bbcb-4f35-bc56-36be86c20d4d', 'villa30kay@gmail.com', 'Test User', 'owner', false, NULL, NULL, '29776f3c-7c86-4cc0-b634-33d081c74567', '2026-06-29 19:37:32.989', '2026-06-29 19:37:32.989'),
	('eec39ace-ac1e-4cac-a590-22b740ef82bd', 'codeflowx1@gmail.com', 'Kamarudeen Balogun', 'owner', false, NULL, NULL, '446bd955-0b77-47d9-b50b-1a3274791793', '2026-07-01 14:54:38.436', '2026-07-01 14:54:38.436');


--
-- Data for Name: websites; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."websites" ("id", "name", "subdomain", "description", "fields", "webhook_url", "status", "published_at", "views", "submissions", "organization_id", "created_at", "updated_at", "landing_page") VALUES
	('cmr3730yl0001pkmswd3rpx2u', 'Gymcan', 'gymcan', 'Gymcan is a gym company', '[{"id":"name","name":"name","label":"Full Name","type":"text","required":true,"placeholder":"John Doe"},{"id":"email","name":"email","label":"Email Address","type":"email","required":true,"placeholder":"john@company.com"}]', NULL, 'draft', NULL, 0, 0, '29776f3c-7c86-4cc0-b634-33d081c74567', '2026-07-02 07:40:30.216', '2026-07-02 07:40:30.216', NULL);


--
-- Data for Name: website_submissions; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: buckets; Type: TABLE DATA; Schema: storage; Owner: supabase_storage_admin
--



--
-- Data for Name: buckets_analytics; Type: TABLE DATA; Schema: storage; Owner: supabase_storage_admin
--



--
-- Data for Name: buckets_vectors; Type: TABLE DATA; Schema: storage; Owner: supabase_storage_admin
--



--
-- Data for Name: objects; Type: TABLE DATA; Schema: storage; Owner: supabase_storage_admin
--



--
-- Data for Name: s3_multipart_uploads; Type: TABLE DATA; Schema: storage; Owner: supabase_storage_admin
--



--
-- Data for Name: s3_multipart_uploads_parts; Type: TABLE DATA; Schema: storage; Owner: supabase_storage_admin
--



--
-- Data for Name: vector_indexes; Type: TABLE DATA; Schema: storage; Owner: supabase_storage_admin
--



--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE SET; Schema: auth; Owner: supabase_auth_admin
--

SELECT pg_catalog.setval('"auth"."refresh_tokens_id_seq"', 120, true);


--
-- PostgreSQL database dump complete
--

-- \unrestrict DMJviEn7DyXTsdvApy7IlWUxJD4J0fcVVBeAWLaX7ex725J98Yc0s1pYsHagkr8

RESET ALL;
