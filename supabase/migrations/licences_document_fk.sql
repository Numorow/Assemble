-- licences.document_id was created as a bare uuid column with NO foreign key.
-- PostgREST therefore can't resolve the `document:documents(...)` embedded
-- join — those queries 400 (PGRST200) and every licence list that joins the
-- document renders empty. Adding the FK fixes the API relationship and gives
-- referential integrity; deleting a document unlinks rather than orphans.

alter table public.licences
  add constraint licences_document_id_fkey
  foreign key (document_id) references public.documents(id) on delete set null;
