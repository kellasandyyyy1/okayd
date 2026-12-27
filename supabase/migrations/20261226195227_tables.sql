-- Tables for okayd. Access rules are in the next migration.

create type public.project_status as enum (
  'draft', 'brief_sent', 'brief_approved', 'in_review', 'approved', 'payment_sent', 'paid'
);
create type public.comment_author as enum ('editor', 'client');
create type public.change_state as enum ('needs_fee', 'fee_offered', 'accepted', 'declined', 'done');
create type public.payment_method as enum ('gcash', 'maya', 'bank');
create type public.payment_state as enum ('submitted', 'confirmed', 'rejected');
create type public.notification_kind as enum (
  'brief_approved', 'comment', 'changes_requested', 'extra_round_requested',
  'fee_accepted', 'fee_declined', 'version_approved', 'payment_sent'
);

-- One per editor. Clients never have an account.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  -- Where clients send money. Shown to a client only once their project is approved.
  account_name text check (char_length(account_name) <= 120),
  gcash_number text check (gcash_number ~ '^09[0-9]{9}$'),
  maya_number text check (maya_number ~ '^09[0-9]{9}$'),
  bank_name text check (char_length(bank_name) <= 80),
  bank_account_number text check (bank_account_number ~ '^[0-9 -]{4,34}$'),
  -- QR code image in the private "payment-qr" bucket, always in the editor's own folder.
  qr_path text check (split_part(qr_path, '/', 1) = id::text),
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  client_name text not null check (char_length(btrim(client_name)) between 1 and 120),
  client_email text check (char_length(client_email) <= 254 and client_email like '%_@_%'),
  amount numeric(12, 2) not null check (amount > 0), -- Philippine pesos
  addons numeric(12, 2) not null default 0 check (addons >= 0), -- accepted fees for extra rounds
  total numeric(12, 2) generated always as (amount + addons) stored,
  status public.project_status not null default 'draft',
  approved_version_id uuid,
  approved_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_owner_idx on public.projects (owner_id, updated_at desc);

create table public.briefs (
  project_id uuid primary key references public.projects (id) on delete cascade,
  goal text not null check (char_length(btrim(goal)) between 1 and 2000),
  deliverables text not null check (char_length(btrim(deliverables)) between 1 and 2000),
  reference_links text check (char_length(reference_links) <= 2000),
  due_date date,
  revisions_included smallint not null default 2 check (revisions_included between 0 and 50),
  updated_at timestamptz not null default now()
);

create table public.versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  number integer not null,
  note text check (char_length(note) <= 1000),
  -- Paths in the private "previews" and "finals" buckets. Type and size are
  -- copied from Storage by a trigger, never taken from the browser.
  preview_path text not null unique,
  preview_type text not null,
  preview_size bigint not null,
  final_path text unique,
  final_name text check (char_length(final_name) between 1 and 200),
  final_type text,
  final_size bigint,
  created_at timestamptz not null default now(),
  unique (project_id, number),
  unique (id, project_id),
  check ((final_path is null) = (final_name is null))
);

alter table public.projects
  add constraint projects_approved_version_fkey
  foreign key (approved_version_id, id) references public.versions (id, project_id);
create index projects_approved_version_idx on public.projects (approved_version_id, id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  version_id uuid, -- null: a comment on the brief
  author public.comment_author not null default 'editor',
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  time_ms integer check (time_ms >= 0), -- position in a video
  pin_x real check (pin_x between 0 and 1), -- position on an image
  pin_y real check (pin_y between 0 and 1),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  check ((pin_x is null) = (pin_y is null)),
  -- Both columns, so a comment can't point at another project's version.
  foreign key (version_id, project_id) references public.versions (id, project_id) on delete cascade
);
create index comments_project_idx on public.comments (project_id, created_at);
create index comments_version_idx on public.comments (version_id, project_id);

-- One row each time a client asks for changes. The first ones, up to the brief's
-- revisions_included, are part of the price. After that the editor sets a fee:
--   included:   accepted > done
--   over limit: needs_fee > fee_offered > accepted > done, or declined by the client
create table public.change_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  version_id uuid not null,
  included boolean not null,
  fee numeric(12, 2) check (fee between 0 and 9999999),
  state public.change_state not null,
  created_at timestamptz not null default now(),
  check (case
    when included then fee is null and state in ('accepted', 'done')
    when state = 'needs_fee' then fee is null
    when state = 'declined' then true
    else fee is not null
  end),
  foreign key (version_id, project_id) references public.versions (id, project_id) on delete cascade
);
create index change_requests_project_idx on public.change_requests (project_id, created_at desc);
create index change_requests_version_idx on public.change_requests (version_id, project_id);
create unique index change_requests_one_open_idx on public.change_requests (project_id)
  where state in ('needs_fee', 'fee_offered', 'accepted');

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  method public.payment_method not null,
  reference text not null check (char_length(reference) <= 64),
  -- "gc-123 456" and "GC123456" are the same payment.
  reference_key text not null generated always as (upper(regexp_replace(reference, '[^A-Za-z0-9]', '', 'g'))) stored
    check (char_length(reference_key) >= 4),
  receipt_path text not null unique, -- in the private "receipts" bucket
  receipt_hash text not null check (receipt_hash ~ '^[0-9a-f]{64}$'), -- SHA-256 of the file
  state public.payment_state not null default 'submitted',
  reject_reason text check (char_length(reject_reason) <= 500),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  check (state <> 'rejected' or char_length(btrim(coalesce(reject_reason, ''))) > 0)
);
create index payments_project_idx on public.payments (project_id, submitted_at desc);
-- For spotting a payment that was already used.
create index payments_reference_idx on public.payments (reference_key);
create index payments_receipt_idx on public.payments (receipt_hash);
-- At most one payment waiting for, or past, confirmation.
create unique index payments_one_open_idx on public.payments (project_id) where state <> 'rejected';

-- What clients did, for the editor. Written only by triggers.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  kind public.notification_kind not null,
  times integer not null default 1, -- unread comments on a project share one row
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_owner_idx on public.notifications (owner_id, created_at desc);
create index notifications_project_idx on public.notifications (project_id);
create unique index notifications_one_comment_idx on public.notifications (project_id)
  where kind = 'comment' and read_at is null;

-- Not reachable through the API.
create schema private;

-- Tokens are looked up by SHA-256. The token itself is encrypted in Supabase Vault,
-- so the owner can copy the link again but a leaked table can't reveal it.
create table private.client_links (
  project_id uuid primary key references public.projects (id) on delete cascade,
  token_hash text not null unique,
  secret_id uuid not null,
  created_at timestamptz not null default now()
);

create table private.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 1
);
create index rate_limits_window_idx on private.rate_limits (window_start);
