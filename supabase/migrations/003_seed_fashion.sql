-- STYLEORA Bangladesh Fashion E-Commerce Platform
-- Migration 003: Initial Store Settings, Categories, Shipping Zones, Coupons & Catalog Seed

INSERT INTO public.store_settings (id, brand_name)
VALUES (1, 'STYLEORA')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.shipping_zones (code, name, name_bn, zone_type, districts, charge_bdt, free_shipping_min_bdt, estimated_days)
VALUES
  ('INSIDE_DHAKA', 'Inside Dhaka Metro', 'ঢাকা মেট্রো', 'inside_dhaka', ARRAY['Dhaka'], 70, 3000, '24-48 hours'),
  ('DHAKA_SUBURBS', 'Dhaka Suburbs (Savar, Gazipur, Narayanganj)', 'ঢাকা উপশহর', 'custom', ARRAY['Gazipur', 'Narayanganj', 'Savar'], 100, 3500, '2-3 business days'),
  ('OUTSIDE_DHAKA', 'Outside Dhaka (All 64 Districts)', 'ঢাকার বাইরে (সারাদেশ)', 'outside_dhaka', ARRAY['Chattogram', 'Sylhet', 'Rajshahi', 'Khulna', 'Barishal', 'Rangpur', 'Mymensingh', 'Cumilla'], 130, 4500, '3-5 business days')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.categories (name, name_bn, slug, audience, sort_order, image_url)
VALUES
  ('Men', 'পুরুষদের কালেকশন', 'men', 'men', 1, '/images/fashion_men_tailored.jpg'),
  ('Women', 'নারীদের কালেকশন', 'women', 'women', 2, '/images/fashion_women_atelier.jpg'),
  ('Kids', 'বাচ্চাদের কালেকশন', 'kids', 'kids', 3, '/images/fashion_kids_collection.jpg'),
  ('Boys', 'ছেলেদের পোশাক', 'boys', 'boys', 4, '/images/fashion_kids_collection.jpg'),
  ('Girls', 'মেয়েদের পোশাক', 'girls', 'girls', 5, '/images/fashion_kids_collection.jpg'),
  ('T-Shirts', 'টি-শার্ট', 't-shirts', 'all', 6, '/images/fashion_outerwear_denim.jpg'),
  ('Shirts', 'শার্ট', 'shirts', 'men', 7, '/images/fashion_men_tailored.jpg'),
  ('Jeans & Pants', 'জিন্স ও প্যান্ট', 'jeans-pants', 'all', 8, '/images/fashion_men_tailored.jpg'),
  ('Hoodies & Jackets', 'হুডি ও জ্যাকেট', 'hoodies-jackets', 'all', 9, '/images/fashion_outerwear_denim.jpg'),
  ('Panjabi', 'পাঞ্জাবি', 'panjabi', 'men', 10, '/images/fashion_panjabi_festive.jpg')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.coupons (code, title, title_bn, discount_type, discount_value, min_purchase_bdt, max_discount_bdt, first_order_only, usage_limit)
VALUES
  ('STYLE15', '15% off on orders above ৳2,000', '২,০০০৳+ অর্ডারে ১৫% ছাড়', 'percentage', 15, 2000, 800, FALSE, 2000),
  ('WELCOME500', '৳500 off on your first STYLEORA order', 'প্রথম অর্ডারে ৫০০৳ ছাড়', 'fixed', 500, 2500, 500, TRUE, 1000),
  ('DHAKAFREE', 'Free delivery on orders above ৳1,500', '১,৫০০৳+ অর্ডারে ফ্রি ডেলিভারি', 'free_shipping', 0, 1500, 150, FALSE, 3000)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.banners (placement, title, title_bn, subtitle, subtitle_bn, cta_label, cta_label_bn, cta_href, image_url, sort_order)
VALUES
  (
    'hero',
    'Tailored for Modern Bangladesh',
    'আধুনিক বাংলাদেশের জন্য নিখুঁত ফ্যাশন',
    'Breathable organic linens, heritage Panjabi craft, and precision everyday essentials delivered across 64 districts.',
    'খাঁটি কটন ও লিনেন, ঐতিহ্যবাহী পাঞ্জাবি এবং নিত্যদিনের প্রিমিয়াম পোশাক সারাদেশে হোম ডেলিভারি।',
    'Explore Collection',
    'কালেকশন দেখুন',
    '/shop',
    '/images/hero_fashion_campaign.jpg',
    1
  ),
  (
    'seasonal',
    'Festive & Monsoon Atelier Edit',
    'উৎসব ও মৌসুমি কালেকশন',
    'Lightweight cotton-silk Panjabis, linen co-ords, and water-repellent outerwear crafted in Dhaka.',
    'হালকা কটন-সিল্ক পাঞ্জাবি, লিনেন কো-অর্ড এবং মৌসুমি জ্যাকেট।',
    'Shop Festive Panjabi',
    'পাঞ্জাবি দেখুন',
    '/collections/panjabi',
    '/images/fashion_panjabi_festive.jpg',
    2
  )
ON CONFLICT DO NOTHING;
