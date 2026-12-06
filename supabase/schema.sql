-- À portée · structure de base de données pour Supabase (PostgreSQL)
-- À exécuter dans l'éditeur SQL de Supabase quand la maquette sera validée.
-- Aucune clé secrète ici. La clé "service_role" ne doit JAMAIS aller dans le code du navigateur.

-- ============ Types ============
create type account_type as enum ('particulier', 'commerce', 'etudiant');
create type user_role as enum ('user', 'moderator');
create type listing_category as enum ('emploi', 'aide', 'logement', 'service');
create type listing_direction as enum ('offer', 'request');
create type listing_status as enum ('pending', 'approved', 'rejected', 'hidden', 'expired', 'withdrawn');
create type price_unit as enum ('heure', 'jour', 'semaine', 'mois', 'mission', 'discuter');
create type report_reason as enum ('arnaque', 'expiree', 'inapproprie', 'autre');
create type report_status as enum ('open', 'resolved');
create type promo_status as enum ('pending_payment', 'active', 'expired', 'cancelled');

-- ============ Tables ============
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 40),
  account_type account_type not null default 'particulier',
  is_minor boolean not null default false,
  role user_role not null default 'user',
  created_at timestamptz not null default now()
);

create table listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 5 and 80),
  category listing_category not null,
  direction listing_direction not null,
  description text not null check (char_length(description) between 20 and 1000),
  quartier text not null check (char_length(quartier) between 2 and 60),
  amount integer check (amount is null or amount between 0 and 100000000),
  unit price_unit,
  -- Contact affiché seulement avec consentement explicite.
  contact_consent boolean not null default false,
  contact_phone text check (contact_phone is null or contact_phone ~ '^\+?[0-9 .-]{8,20}$'),
  contact_whatsapp boolean not null default false,
  status listing_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  constraint contact_needs_consent check (contact_consent or contact_phone is null),
  constraint no_phone_in_text check (description !~ '(\+?[0-9][ .-]?){8,}' and title !~ '(\+?[0-9][ .-]?){8,}')
);
create index listings_public_idx on listings (status, expires_at, created_at desc);

create table favorites (
  user_id uuid not null references profiles(id) on delete cascade default auth.uid(),
  listing_id uuid not null references listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings(id) on delete cascade,
  reporter_id uuid references profiles(id) on delete set null default auth.uid(),
  reason report_reason not null,
  details text check (char_length(details) <= 500),
  status report_status not null default 'open',
  created_at timestamptz not null default now()
);

-- Prix fixés par l'administrateur. Aucun montant n'est inventé : price_fcfa reste vide tant qu'il n'est pas décidé.
create table promotion_plans (
  weeks smallint primary key check (weeks in (1, 2, 3)),
  price_fcfa integer check (price_fcfa is null or price_fcfa >= 0),
  active boolean not null default false
);
insert into promotion_plans (weeks) values (1), (2), (3);

create table listing_promotions (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings(id) on delete cascade,
  weeks smallint not null references promotion_plans(weeks),
  starts_at timestamptz,
  ends_at timestamptz,
  status promo_status not null default 'pending_payment',
  -- Référence fournie par le prestataire de paiement plus tard. JAMAIS de numéro de carte ni de code Mobile Money.
  payment_reference text,
  created_at timestamptz not null default now()
);

-- ============ Fonctions utilitaires ============
create or replace function is_moderator() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'moderator');
$$;

-- Création automatique du profil (rôle toujours 'user').
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Un utilisateur ne peut jamais changer son propre rôle.
create or replace function protect_profile_role() returns trigger
language plpgsql as $$
begin
  -- auth.uid() est vide dans l'éditeur SQL de Supabase (administrateur) : autorisé.
  if new.role is distinct from old.role and auth.uid() is not null and not is_moderator() then
    raise exception 'Changement de rôle interdit';
  end if;
  return new;
end $$;
create trigger profiles_protect_role before update on profiles
  for each row execute function protect_profile_role();

-- Garde-fous sur les annonces : un annonceur ne choisit ni son statut, ni sa date d'expiration.
create or replace function protect_listing() returns trigger
language plpgsql as $$
declare minor boolean;
begin
  -- Modérateur, ou serveur / éditeur SQL (auth.uid() vide) : pas de restriction.
  if auth.uid() is null or is_moderator() then
    new.updated_at := now();
    return new;
  end if;
  select is_minor into minor from profiles where id = auth.uid();
  if coalesce(minor, false) then
    new.contact_consent := false; new.contact_phone := null; new.contact_whatsapp := false;
  end if;
  if tg_op = 'INSERT' then
    new.owner_id := auth.uid();
    new.status := 'pending';
    new.created_at := now();
    new.expires_at := now() + interval '30 days';
  else
    new.owner_id := old.owner_id;
    new.created_at := old.created_at;
    new.expires_at := old.expires_at;
    -- Le propriétaire peut seulement retirer son annonce, ou la modifier (elle repasse alors en attente).
    if new.status = 'withdrawn' then
      null;
    else
      new.status := 'pending';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger listings_protect before insert or update on listings
  for each row execute function protect_listing();

-- ============ Règles d'accès (RLS) ============
alter table profiles enable row level security;
alter table listings enable row level security;
alter table favorites enable row level security;
alter table reports enable row level security;
alter table promotion_plans enable row level security;
alter table listing_promotions enable row level security;

-- profiles : chacun voit et modifie son profil ; les modérateurs voient tout.
create policy "profil: lecture" on profiles for select using (id = auth.uid() or is_moderator());
create policy "profil: modification" on profiles for update using (id = auth.uid() or is_moderator());

-- listings : le public ne voit que les annonces approuvées et non expirées.
create policy "annonces: lecture publique" on listings for select
  using (status = 'approved' and expires_at > now());
create policy "annonces: lecture propriétaire" on listings for select using (owner_id = auth.uid());
create policy "annonces: lecture modération" on listings for select using (is_moderator());
create policy "annonces: création" on listings for insert to authenticated
  with check (owner_id = auth.uid() and status = 'pending');
create policy "annonces: modification propriétaire" on listings for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid() and status in ('pending', 'withdrawn'));
create policy "annonces: modification modération" on listings for update to authenticated
  using (is_moderator()) with check (is_moderator());
create policy "annonces: suppression" on listings for delete to authenticated
  using (owner_id = auth.uid() or is_moderator());

-- Vue publique sans le propriétaire (évite d'exposer l'identifiant du compte).
create view public_listings with (security_invoker = true) as
  select id, title, category, direction, description, quartier, amount, unit,
         case when contact_consent then contact_phone end as contact_phone,
         contact_consent and contact_whatsapp as contact_whatsapp,
         created_at, expires_at
  from listings where status = 'approved' and expires_at > now();

-- favorites : chacun gère uniquement les siens.
create policy "favoris: lecture" on favorites for select using (user_id = auth.uid());
create policy "favoris: ajout" on favorites for insert to authenticated with check (user_id = auth.uid());
create policy "favoris: suppression" on favorites for delete using (user_id = auth.uid());

-- reports : tout le monde peut signaler, seule la modération lit et traite.
create policy "signalements: création" on reports for insert
  with check (status = 'open' and (reporter_id is null or reporter_id = auth.uid()));
create policy "signalements: lecture modération" on reports for select using (is_moderator());
create policy "signalements: traitement modération" on reports for update using (is_moderator());

-- promotion_plans : lecture publique, modification réservée à l'administrateur (via le tableau Supabase).
create policy "forfaits: lecture" on promotion_plans for select using (true);

-- listing_promotions : l'annonceur peut demander une mise en avant, jamais l'activer.
create policy "promo: lecture" on listing_promotions for select using (
  is_moderator() or exists (select 1 from listings l where l.id = listing_id and l.owner_id = auth.uid())
);
create policy "promo: demande" on listing_promotions for insert to authenticated with check (
  status = 'pending_payment' and payment_reference is null and starts_at is null and ends_at is null
  and exists (select 1 from listings l where l.id = listing_id and l.owner_id = auth.uid())
);
-- Pas de policy UPDATE : seul le serveur (fonction avec la clé service_role, après confirmation
-- du prestataire de paiement) peut passer une promotion à 'active' et fixer ses dates.

-- ============ Tâche quotidienne conseillée ============
-- Avec l'extension pg_cron :
-- select cron.schedule('expirer-annonces', '0 3 * * *',
--   $$update listings set status = 'expired' where status = 'approved' and expires_at < now();
--     update listing_promotions set status = 'expired' where status = 'active' and ends_at < now();$$);

-- ============ Premier modérateur ============
-- Dans l'éditeur SQL (jamais depuis le navigateur) :
-- update profiles set role = 'moderator' where id = '<identifiant du compte>';
