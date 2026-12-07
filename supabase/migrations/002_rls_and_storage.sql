-- STYLEORA Bangladesh Fashion E-Commerce Platform
-- Migration 002: Row Level Security (RLS) Policies & Supabase Storage Buckets

-- Role helper functions
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role IN ('super_admin', 'admin')
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_delivery_manager()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role IN ('super_admin', 'admin', 'delivery_manager')
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_delivery_staff()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'delivery_staff'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Enable RLS across all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.return_requests ENABLE ROW LEVEL SECURITY;

-- Profiles & Roles
CREATE POLICY "profiles_self_or_admin_read" ON public.profiles FOR SELECT USING (id = auth.uid() OR public.is_admin());
CREATE POLICY "profiles_self_update" ON public.profiles FOR UPDATE USING (id = auth.uid() OR public.is_admin());
CREATE POLICY "user_roles_self_or_admin_read" ON public.user_roles FOR SELECT USING (user_id = auth.uid() OR public.is_admin());
CREATE POLICY "user_roles_admin_manage" ON public.user_roles FOR ALL USING (public.is_admin());

-- Addresses
CREATE POLICY "addresses_owner_all" ON public.addresses FOR ALL USING (user_id = auth.uid() OR public.is_admin());

-- Public Storefront Catalog (read-only for public, admin-only write)
CREATE POLICY "categories_public_read" ON public.categories FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "categories_admin_write" ON public.categories FOR ALL USING (public.is_admin());

CREATE POLICY "products_public_read" ON public.products FOR SELECT USING (is_published = TRUE OR public.is_admin());
CREATE POLICY "products_admin_write" ON public.products FOR ALL USING (public.is_admin());

CREATE POLICY "product_images_public_read" ON public.product_images FOR SELECT USING (TRUE);
CREATE POLICY "product_images_admin_write" ON public.product_images FOR ALL USING (public.is_admin());

CREATE POLICY "variants_public_read" ON public.product_variants FOR SELECT USING (TRUE);
CREATE POLICY "variants_admin_write" ON public.product_variants FOR ALL USING (public.is_admin());

CREATE POLICY "inventory_public_read" ON public.inventory FOR SELECT USING (TRUE);
CREATE POLICY "inventory_admin_write" ON public.inventory FOR ALL USING (public.is_admin());

CREATE POLICY "banners_public_read" ON public.banners FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "banners_admin_write" ON public.banners FOR ALL USING (public.is_admin());

CREATE POLICY "shipping_zones_public_read" ON public.shipping_zones FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "shipping_zones_admin_write" ON public.shipping_zones FOR ALL USING (public.is_admin());

CREATE POLICY "store_settings_public_read" ON public.store_settings FOR SELECT USING (TRUE);
CREATE POLICY "store_settings_admin_write" ON public.store_settings FOR ALL USING (public.is_admin());

CREATE POLICY "coupons_public_read" ON public.coupons FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "coupons_admin_write" ON public.coupons FOR ALL USING (public.is_admin());

-- Cart & Wishlist (strictly per-user)
CREATE POLICY "carts_owner_all" ON public.carts FOR ALL USING (user_id = auth.uid());
CREATE POLICY "cart_items_owner_all" ON public.cart_items FOR ALL USING (
  EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_items.cart_id AND c.user_id = auth.uid())
);
CREATE POLICY "wishlists_owner_all" ON public.wishlists FOR ALL USING (user_id = auth.uid());
CREATE POLICY "wishlist_items_owner_all" ON public.wishlist_items FOR ALL USING (
  EXISTS (SELECT 1 FROM public.wishlists w WHERE w.id = wishlist_items.wishlist_id AND w.user_id = auth.uid())
);

-- Orders & Delivery Assignments
CREATE POLICY "orders_owner_staff_admin_read" ON public.orders FOR SELECT USING (
  user_id = auth.uid()
  OR public.is_delivery_manager()
  OR EXISTS (
    SELECT 1 FROM public.delivery_assignments da
    JOIN public.delivery_staff ds ON ds.id = da.staff_id
    WHERE da.order_id = orders.id AND ds.user_id = auth.uid()
  )
);
CREATE POLICY "orders_admin_manage" ON public.orders FOR ALL USING (public.is_delivery_manager());

CREATE POLICY "order_items_read" ON public.order_items FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_items.order_id
      AND (o.user_id = auth.uid() OR public.is_delivery_manager() OR EXISTS (
        SELECT 1 FROM public.delivery_assignments da
        JOIN public.delivery_staff ds ON ds.id = da.staff_id
        WHERE da.order_id = o.id AND ds.user_id = auth.uid()
      ))
  )
);

CREATE POLICY "order_history_read" ON public.order_status_history FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_status_history.order_id
      AND (o.user_id = auth.uid() OR public.is_delivery_manager())
  )
);

CREATE POLICY "payments_owner_or_admin" ON public.payments FOR SELECT USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = payments.order_id AND o.user_id = auth.uid())
);

CREATE POLICY "coupon_usage_owner_or_admin" ON public.coupon_usage FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

-- Delivery Staff & Tracking
CREATE POLICY "delivery_staff_self_or_manager" ON public.delivery_staff FOR SELECT USING (user_id = auth.uid() OR public.is_delivery_manager());
CREATE POLICY "delivery_staff_manager_write" ON public.delivery_staff FOR ALL USING (public.is_delivery_manager());

CREATE POLICY "delivery_assignments_staff_or_manager" ON public.delivery_assignments FOR SELECT USING (
  public.is_delivery_manager() OR EXISTS (SELECT 1 FROM public.delivery_staff ds WHERE ds.id = delivery_assignments.staff_id AND ds.user_id = auth.uid())
);
CREATE POLICY "delivery_assignments_manager_write" ON public.delivery_assignments FOR ALL USING (public.is_delivery_manager());

CREATE POLICY "delivery_tracking_read" ON public.delivery_tracking FOR SELECT USING (
  public.is_delivery_manager() OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = delivery_tracking.order_id AND o.user_id = auth.uid())
);

-- Reviews, Notifications, Newsletter, Returns
CREATE POLICY "reviews_public_read" ON public.product_reviews FOR SELECT USING (is_approved = TRUE OR user_id = auth.uid() OR public.is_admin());
CREATE POLICY "reviews_auth_insert" ON public.product_reviews FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "reviews_admin_manage" ON public.product_reviews FOR ALL USING (public.is_admin());

CREATE POLICY "notifications_owner_read" ON public.notifications FOR SELECT USING (user_id = auth.uid() OR public.is_admin());
CREATE POLICY "notifications_owner_update" ON public.notifications FOR UPDATE USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "newsletter_public_insert" ON public.newsletter_subscribers FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "newsletter_admin_read" ON public.newsletter_subscribers FOR SELECT USING (public.is_admin());

CREATE POLICY "returns_owner_or_admin" ON public.return_requests FOR ALL USING (user_id = auth.uid() OR public.is_admin());

-- Storage Buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-images', 'product-images', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('product-gallery', 'product-gallery', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('category-images', 'category-images', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('homepage-banners', 'homepage-banners', TRUE, 8388608, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('customer-avatars', 'customer-avatars', TRUE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Storage RLS Policies
CREATE POLICY "public_read_fashion_assets" ON storage.objects FOR SELECT USING (
  bucket_id IN ('product-images', 'product-gallery', 'category-images', 'homepage-banners', 'customer-avatars')
);
CREATE POLICY "admin_manage_store_assets" ON storage.objects FOR ALL USING (
  bucket_id IN ('product-images', 'product-gallery', 'category-images', 'homepage-banners') AND public.is_admin()
);
CREATE POLICY "customer_manage_own_avatar" ON storage.objects FOR ALL USING (
  bucket_id = 'customer-avatars' AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Enable Realtime on key tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.order_status_history;
ALTER PUBLICATION supabase_realtime ADD TABLE public.delivery_assignments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE public.product_variants;
