-- Anonymous visitors may read public catalog/reviews but must not receive write privileges.
revoke insert, update, delete on public.categories, public.reviews, public.shopnova_product_reports, public.shopnova_product_reviews from anon;
