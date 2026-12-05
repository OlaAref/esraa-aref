-- Optional external materials link (e.g. a Google Drive folder). Shown to students as a QR code.
alter table public.lessons
    add column if not exists resource_url text
    check (resource_url is null or resource_url ~ '^https://');
