alter table public.auctions add column address text, add column distance text, add column category text, add column buyer_premium text;
comment on column public.auctions.distance is 'Approximate driving miles from central Charlotte, NC; not live routing.';
comment on column public.auctions.buyer_premium is 'Published or auction-specific fee note; confirm before bidding.';
