import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getStoreDb, slugify } from '@/lib/server/store';
import { getAuthenticatedUser, hasRole, hashPassword } from '@/lib/server/auth';
import { validateBangladeshPhone } from '@/lib/bangladesh';
import type { UserRole } from '@/types/fashion';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!hasRole(user, ['super_admin', 'admin'])) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const db = getStoreDb();
  const action = String(body.action || '');

  if (action === 'save_category') {
    const id = body.id ? Number(body.id) : null;
    const name = String(body.name || '').trim();
    if (!name) return NextResponse.json({ error: 'Category name is required.' }, { status: 400 });
    if (id) {
      const cat = db.categories.find((c) => c.id === id);
      if (!cat) return NextResponse.json({ error: 'Category not found.' }, { status: 404 });
      cat.name = name;
      cat.nameBn = String(body.nameBn || cat.nameBn);
      cat.description = String(body.description || cat.description);
      cat.imageUrl = String(body.imageUrl || cat.imageUrl);
      cat.isActive = typeof body.isActive === 'boolean' ? body.isActive : cat.isActive;
      return NextResponse.json({ category: cat });
    }
    const category = {
      id: ++db.seq.category,
      parentId: body.parentId ? Number(body.parentId) : null,
      name,
      nameBn: String(body.nameBn || name),
      slug: slugify(String(body.slug || name)),
      description: String(body.description || ''),
      imageUrl: String(body.imageUrl || '/images/fashion_men_tailored.jpg'),
      audience: (String(body.audience || 'all') as 'all' | 'men' | 'women' | 'kids' | 'boys' | 'girls'),
      sortOrder: db.categories.length + 1,
      isActive: true,
    };
    db.categories.push(category);
    return NextResponse.json({ category }, { status: 201 });
  }

  if (action === 'delete_category') {
    const id = Number(body.id);
    const idx = db.categories.findIndex((c) => c.id === id);
    if (idx >= 0) db.categories.splice(idx, 1);
    return NextResponse.json({ deleted: true });
  }

  if (action === 'save_coupon') {
    const code = String(body.code || '').trim().toUpperCase();
    if (!code) return NextResponse.json({ error: 'Coupon code is required.' }, { status: 400 });
    const id = body.id ? Number(body.id) : null;
    if (id) {
      const coupon = db.coupons.find((c) => c.id === id);
      if (!coupon) return NextResponse.json({ error: 'Coupon not found.' }, { status: 404 });
      coupon.code = code;
      coupon.title = String(body.title || coupon.title);
      coupon.discountType = (body.discountType as typeof coupon.discountType) || coupon.discountType;
      coupon.discountValue = Number(body.discountValue ?? coupon.discountValue);
      coupon.minPurchaseBdt = Number(body.minPurchaseBdt ?? coupon.minPurchaseBdt);
      coupon.maxDiscountBdt = Number(body.maxDiscountBdt ?? coupon.maxDiscountBdt);
      coupon.isActive = typeof body.isActive === 'boolean' ? body.isActive : coupon.isActive;
      return NextResponse.json({ coupon });
    }
    const coupon = {
      id: ++db.seq.coupon,
      code,
      title: String(body.title || `${code} Offer`),
      titleBn: String(body.titleBn || `${code} অফার`),
      discountType: (body.discountType as 'percentage' | 'fixed' | 'free_shipping') || 'percentage',
      discountValue: Number(body.discountValue || 10),
      minPurchaseBdt: Number(body.minPurchaseBdt || 1000),
      maxDiscountBdt: Number(body.maxDiscountBdt || 500),
      firstOrderOnly: Boolean(body.firstOrderOnly),
      categoryId: body.categoryId ? Number(body.categoryId) : null,
      productId: body.productId ? Number(body.productId) : null,
      startsAt: null,
      expiresAt: body.expiresAt ? String(body.expiresAt) : null,
      usageLimit: Number(body.usageLimit || 1000),
      perCustomerLimit: Number(body.perCustomerLimit || 2),
      usedCount: 0,
      isActive: true,
    };
    db.coupons.unshift(coupon);
    return NextResponse.json({ coupon }, { status: 201 });
  }

  if (action === 'delete_coupon') {
    const id = Number(body.id);
    const idx = db.coupons.findIndex((c) => c.id === id);
    if (idx >= 0) db.coupons.splice(idx, 1);
    return NextResponse.json({ deleted: true });
  }

  if (action === 'update_shipping_zone') {
    const id = Number(body.id);
    const zone = db.shippingZones.find((z) => z.id === id);
    if (!zone) return NextResponse.json({ error: 'Shipping zone not found.' }, { status: 404 });
    if (typeof body.chargeBdt === 'number') zone.chargeBdt = Math.max(0, Math.round(body.chargeBdt));
    if (typeof body.freeShippingMinBdt === 'number') {
      zone.freeShippingMinBdt = Math.max(0, Math.round(body.freeShippingMinBdt));
    }
    if (typeof body.estimatedDays === 'string') zone.estimatedDays = body.estimatedDays.trim();
    if (typeof body.isActive === 'boolean') zone.isActive = body.isActive;
    return NextResponse.json({ shippingZone: zone });
  }

  if (action === 'save_banner') {
    const id = body.id ? Number(body.id) : null;
    if (id) {
      const banner = db.banners.find((b) => b.id === id);
      if (!banner) return NextResponse.json({ error: 'Banner not found.' }, { status: 404 });
      banner.title = String(body.title ?? banner.title);
      banner.titleBn = String(body.titleBn ?? banner.titleBn);
      banner.subtitle = String(body.subtitle ?? banner.subtitle);
      banner.subtitleBn = String(body.subtitleBn ?? banner.subtitleBn);
      banner.ctaLabel = String(body.ctaLabel ?? banner.ctaLabel);
      banner.ctaLabelBn = String(body.ctaLabelBn ?? banner.ctaLabelBn);
      banner.ctaHref = String(body.ctaHref ?? banner.ctaHref);
      banner.imageUrl = String(body.imageUrl ?? banner.imageUrl);
      banner.isActive = typeof body.isActive === 'boolean' ? body.isActive : banner.isActive;
      return NextResponse.json({ banner });
    }
    const banner = {
      id: ++db.seq.banner,
      placement: (body.placement as 'hero' | 'announcement' | 'promotional' | 'seasonal') || 'promotional',
      title: String(body.title || 'New Season'),
      titleBn: String(body.titleBn || 'নতুন কালেকশন'),
      subtitle: String(body.subtitle || ''),
      subtitleBn: String(body.subtitleBn || ''),
      ctaLabel: String(body.ctaLabel || 'Shop Now'),
      ctaLabelBn: String(body.ctaLabelBn || 'শপ করুন'),
      ctaHref: String(body.ctaHref || '/shop'),
      imageUrl: String(body.imageUrl || '/images/hero_fashion_campaign.jpg'),
      sortOrder: db.banners.length + 1,
      isActive: true,
    };
    db.banners.push(banner);
    return NextResponse.json({ banner }, { status: 201 });
  }

  if (action === 'moderate_review') {
    const id = Number(body.reviewId);
    const rev = db.reviews.find((r) => r.id === id);
    if (!rev) return NextResponse.json({ error: 'Review not found.' }, { status: 404 });
    rev.isApproved = Boolean(body.isApproved);
    return NextResponse.json({ review: rev });
  }

  if (action === 'delete_review') {
    const id = Number(body.reviewId);
    const idx = db.reviews.findIndex((r) => r.id === id);
    if (idx >= 0) db.reviews.splice(idx, 1);
    return NextResponse.json({ deleted: true });
  }

  if (action === 'update_settings') {
    const s = body.settings as Record<string, unknown>;
    if (s) {
      if (typeof s.brandName === 'string' && s.brandName.trim()) db.settings.brandName = s.brandName.trim();
      if (typeof s.tagline === 'string') db.settings.tagline = s.tagline;
      if (typeof s.taglineBn === 'string') db.settings.taglineBn = s.taglineBn;
      if (typeof s.supportEmail === 'string') db.settings.supportEmail = s.supportEmail;
      if (typeof s.supportPhone === 'string') db.settings.supportPhone = s.supportPhone;
      if (typeof s.whatsappNumber === 'string') db.settings.whatsappNumber = s.whatsappNumber;
      if (typeof s.messengerHandle === 'string') db.settings.messengerHandle = s.messengerHandle;
      if (typeof s.storeAddress === 'string') db.settings.storeAddress = s.storeAddress;
      if (typeof s.announcementText === 'string') db.settings.announcementText = s.announcementText;
      if (typeof s.announcementTextBn === 'string') db.settings.announcementTextBn = s.announcementTextBn;
      if (typeof s.codEnabled === 'boolean') db.settings.codEnabled = s.codEnabled;
      if (typeof s.bkashEnabled === 'boolean') db.settings.bkashEnabled = s.bkashEnabled;
      if (typeof s.nagadEnabled === 'boolean') db.settings.nagadEnabled = s.nagadEnabled;
      if (typeof s.sslcommerzEnabled === 'boolean') db.settings.sslcommerzEnabled = s.sslcommerzEnabled;
      if (typeof s.autoAssignDelivery === 'boolean') db.settings.autoAssignDelivery = s.autoAssignDelivery;
      if (typeof s.seoTitle === 'string') db.settings.seoTitle = s.seoTitle;
      if (typeof s.seoDescription === 'string') db.settings.seoDescription = s.seoDescription;
    }
    return NextResponse.json({ settings: db.settings });
  }

  if (action === 'create_delivery_staff') {
    const phoneCheck = validateBangladeshPhone(String(body.phone || ''));
    if (!phoneCheck.valid) {
      return NextResponse.json({ error: phoneCheck.error }, { status: 400 });
    }
    const emailLower = String(body.email || '').trim().toLowerCase();
    const fullName = String(body.fullName || '').trim();
    const password = String(body.password || 'StyleoraRider2026!');
    if (!emailLower || !fullName) {
      return NextResponse.json({ error: 'Name and email are required.' }, { status: 400 });
    }
    const userId = `staff-${crypto.randomUUID()}`;
    const staff = {
      id: ++db.seq.staff,
      userId,
      fullName,
      phone: phoneCheck.normalized,
      email: emailLower,
      vehicleType: String(body.vehicleType || 'Motorbike'),
      nidNumber: String(body.nidNumber || ''),
      assignedZone: String(body.assignedZone || 'Dhaka Metro'),
      isAvailable: true,
      status: 'active' as const,
      activeDeliveriesCount: 0,
      totalDeliveries: 0,
      onTimeRate: 100,
    };
    db.deliveryStaff.push(staff);
    db.profiles.push({
      id: userId,
      email: emailLower,
      fullName,
      phone: phoneCheck.normalized,
      avatarUrl: '',
      preferredLang: 'en',
      role: 'delivery_staff',
      status: 'active',
      createdAt: new Date().toISOString(),
    });
    db.localCredentials.set(emailLower, {
      userId,
      email: emailLower,
      passwordHash: hashPassword(password),
      role: 'delivery_staff',
      fullName,
      phone: phoneCheck.normalized,
    });
    return NextResponse.json({ staff }, { status: 201 });
  }

  if (action === 'update_user_role') {
    if (user?.role !== 'super_admin') {
      return NextResponse.json({ error: 'Only Super Admin can change user roles.' }, { status: 403 });
    }
    const targetId = String(body.userId || '');
    const role = String(body.role || 'customer') as UserRole;
    const status = (body.status === 'suspended' ? 'suspended' : 'active') as 'active' | 'suspended';
    const profile = db.profiles.find((p) => p.id === targetId);
    if (!profile) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    profile.role = role;
    profile.status = status;
    const cred = db.localCredentials.get(profile.email.toLowerCase());
    if (cred) cred.role = role;
    return NextResponse.json({ profile });
  }

  return NextResponse.json({ error: 'Unsupported management action.' }, { status: 400 });
}
