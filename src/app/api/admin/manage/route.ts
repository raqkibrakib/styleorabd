import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getStoreDb, persistStoreDb, slugify } from '@/lib/server/store';
import { getAuthenticatedUser, hasRole, hashPassword } from '@/lib/server/auth';
import { validateBangladeshPhone } from '@/lib/bangladesh';
import {
  sanitizeGa4Id,
  sanitizeGtmId,
  sanitizeMetaPixelId,
  sanitizeSeoKeywords,
  sanitizeVerificationToken,
} from '@/lib/seo-integrations';
import type { UserRole } from '@/types/fashion';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const res = await handleManagePost(req);
  if (res.ok) {
    persistStoreDb();
  }
  return res;
}

async function handleManagePost(req: NextRequest) {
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
      cat.nameBn = String(body.nameBn ?? cat.nameBn);
      cat.description = String(body.description ?? cat.description);
      cat.imageUrl = String(body.imageUrl ?? cat.imageUrl);
      if (typeof body.audience === 'string') {
        cat.audience = body.audience as typeof cat.audience;
      }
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
    const validPlacements = new Set(['hero', 'announcement', 'promotional', 'seasonal']);
    const incomingPlacement =
      typeof body.placement === 'string' && validPlacements.has(body.placement)
        ? (body.placement as 'hero' | 'announcement' | 'promotional' | 'seasonal')
        : undefined;

    if (id) {
      const banner = db.banners.find((b) => b.id === id);
      if (!banner) return NextResponse.json({ error: 'Banner not found.' }, { status: 404 });
      if (incomingPlacement) banner.placement = incomingPlacement;
      banner.title = String(body.title ?? banner.title);
      banner.titleBn = String(body.titleBn ?? banner.titleBn);
      banner.subtitle = String(body.subtitle ?? banner.subtitle);
      banner.subtitleBn = String(body.subtitleBn ?? banner.subtitleBn);
      banner.ctaLabel = String(body.ctaLabel ?? banner.ctaLabel);
      banner.ctaLabelBn = String(body.ctaLabelBn ?? banner.ctaLabelBn);
      banner.ctaHref = String(body.ctaHref ?? banner.ctaHref);
      banner.imageUrl = String(body.imageUrl ?? banner.imageUrl);
      if (typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder)) {
        banner.sortOrder = Math.max(1, Math.round(body.sortOrder));
      }
      banner.isActive = typeof body.isActive === 'boolean' ? body.isActive : banner.isActive;
      db.banners.sort((a, b) => a.sortOrder - b.sortOrder);
      return NextResponse.json({ banner, banners: db.banners });
    }
    const maxSort = db.banners.reduce((m, b) => Math.max(m, b.sortOrder || 0), 0);
    const nextBannerId = Math.max(db.seq.banner, ...db.banners.map((b) => b.id), 0) + 1;
    db.seq.banner = nextBannerId;
    const banner = {
      id: nextBannerId,
      placement: incomingPlacement || 'hero',
      title: String(body.title || 'New Season'),
      titleBn: String(body.titleBn || 'নতুন কালেকশন'),
      subtitle: String(body.subtitle || ''),
      subtitleBn: String(body.subtitleBn || ''),
      ctaLabel: String(body.ctaLabel || 'SHOP NOW'),
      ctaLabelBn: String(body.ctaLabelBn || 'শপ করুন'),
      ctaHref: String(body.ctaHref || '/shop'),
      imageUrl: String(body.imageUrl || '/images/hero_fashion_campaign.jpg'),
      sortOrder:
        typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder)
          ? Math.max(1, Math.round(body.sortOrder))
          : maxSort + 1,
      isActive: typeof body.isActive === 'boolean' ? body.isActive : true,
    };
    db.banners.push(banner);
    db.banners.sort((a, b) => a.sortOrder - b.sortOrder);
    return NextResponse.json({ banner, banners: db.banners }, { status: 201 });
  }

  if (action === 'save_all_banners') {
    const list = Array.isArray(body.banners) ? (body.banners as Array<Record<string, unknown>>) : [];
    const validPlacements = new Set(['hero', 'announcement', 'promotional', 'seasonal']);
    for (const item of list) {
      const id = Number(item.id);
      const banner = db.banners.find((b) => b.id === id);
      if (!banner) continue;
      if (typeof item.placement === 'string' && validPlacements.has(item.placement)) {
        banner.placement = item.placement as typeof banner.placement;
      }
      banner.title = String(item.title ?? banner.title);
      banner.titleBn = String(item.titleBn ?? banner.titleBn);
      banner.subtitle = String(item.subtitle ?? banner.subtitle);
      banner.subtitleBn = String(item.subtitleBn ?? banner.subtitleBn);
      banner.ctaLabel = String(item.ctaLabel ?? banner.ctaLabel);
      banner.ctaLabelBn = String(item.ctaLabelBn ?? banner.ctaLabelBn);
      banner.ctaHref = String(item.ctaHref ?? banner.ctaHref);
      banner.imageUrl = String(item.imageUrl ?? banner.imageUrl);
      if (typeof item.sortOrder === 'number' && Number.isFinite(item.sortOrder)) {
        banner.sortOrder = Math.max(1, Math.round(item.sortOrder));
      }
      banner.isActive = typeof item.isActive === 'boolean' ? item.isActive : banner.isActive;
    }
    db.banners.sort((a, b) => a.sortOrder - b.sortOrder);
    return NextResponse.json({ banners: db.banners });
  }

  if (action === 'duplicate_banner') {
    const id = Number(body.id);
    const source = db.banners.find((b) => b.id === id);
    if (!source) return NextResponse.json({ error: 'Banner not found.' }, { status: 404 });
    const maxSort = db.banners.reduce((m, b) => Math.max(m, b.sortOrder || 0), 0);
    const nextBannerId = Math.max(db.seq.banner, ...db.banners.map((b) => b.id), 0) + 1;
    db.seq.banner = nextBannerId;
    const copy = {
      ...source,
      id: nextBannerId,
      title: `${source.title} (Copy)`,
      titleBn: `${source.titleBn} (কপি)`,
      sortOrder: maxSort + 1,
    };
    db.banners.push(copy);
    db.banners.sort((a, b) => a.sortOrder - b.sortOrder);
    return NextResponse.json({ banner: copy, banners: db.banners }, { status: 201 });
  }

  if (action === 'reorder_banner') {
    const id = Number(body.id);
    const direction = body.direction === 'up' ? 'up' : 'down';
    db.banners.sort((a, b) => a.sortOrder - b.sortOrder);
    const idx = db.banners.findIndex((b) => b.id === id);
    if (idx < 0) return NextResponse.json({ error: 'Banner not found.' }, { status: 404 });
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx >= 0 && swapIdx < db.banners.length) {
      const current = db.banners[idx];
      const target = db.banners[swapIdx];
      db.banners[idx] = target;
      db.banners[swapIdx] = current;
      db.banners.forEach((b, i) => {
        b.sortOrder = i + 1;
      });
    }
    return NextResponse.json({ banners: db.banners });
  }

  if (action === 'delete_banner') {
    const id = Number(body.id);
    const idx = db.banners.findIndex((b) => b.id === id);
    if (idx < 0) return NextResponse.json({ error: 'Banner not found.' }, { status: 404 });
    db.banners.splice(idx, 1);
    db.banners.forEach((b, i) => {
      b.sortOrder = i + 1;
    });
    return NextResponse.json({ deleted: true, banners: db.banners });
  }

  if (action === 'restock_low_stock') {
    const addAmount = Math.max(1, Math.min(100, Number(body.amount || 10)));
    let updatedCount = 0;
    for (const product of db.products) {
      for (const variant of product.variants) {
        if (variant.isActive && variant.stockQuantity <= variant.lowStockThreshold) {
          variant.stockQuantity += addAmount;
          updatedCount++;
        }
      }
    }
    return NextResponse.json({ updatedCount, addAmount });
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
      if (s.defaultLang === 'bn' || s.defaultLang === 'en') db.settings.defaultLang = s.defaultLang;
      if (typeof s.supportEmail === 'string') db.settings.supportEmail = s.supportEmail;
      if (typeof s.supportPhone === 'string') db.settings.supportPhone = s.supportPhone;
      if (typeof s.whatsappNumber === 'string') db.settings.whatsappNumber = s.whatsappNumber;
      if (typeof s.messengerHandle === 'string') db.settings.messengerHandle = s.messengerHandle;
      if (typeof s.storeAddress === 'string') db.settings.storeAddress = s.storeAddress;
      if (typeof s.storeAddressBn === 'string') db.settings.storeAddressBn = s.storeAddressBn;
      if (typeof s.storeHours === 'string') db.settings.storeHours = s.storeHours;
      if (typeof s.storeHoursBn === 'string') db.settings.storeHoursBn = s.storeHoursBn;
      if (typeof s.storeMapLabel === 'string') db.settings.storeMapLabel = s.storeMapLabel;
      if (typeof s.storeMapLabelBn === 'string') db.settings.storeMapLabelBn = s.storeMapLabelBn;
      if (typeof s.storeLat === 'number' && Number.isFinite(s.storeLat)) {
        db.settings.storeLat = Math.max(-90, Math.min(90, s.storeLat));
      }
      if (typeof s.storeLng === 'number' && Number.isFinite(s.storeLng)) {
        db.settings.storeLng = Math.max(-180, Math.min(180, s.storeLng));
      }
      if (typeof s.announcementEnabled === 'boolean') db.settings.announcementEnabled = s.announcementEnabled;
      if (typeof s.announcementText === 'string') db.settings.announcementText = s.announcementText;
      if (typeof s.announcementTextBn === 'string') db.settings.announcementTextBn = s.announcementTextBn;
      if (typeof s.homeGridLimit === 'number' && Number.isFinite(s.homeGridLimit)) {
        db.settings.homeGridLimit = Math.max(6, Math.min(48, Math.round(s.homeGridLimit)));
      }
      if (typeof s.showSeasonalCarousel === 'boolean') db.settings.showSeasonalCarousel = s.showSeasonalCarousel;
      if (typeof s.showOutfitInspiration === 'boolean') db.settings.showOutfitInspiration = s.showOutfitInspiration;
      if (typeof s.showJustDropped === 'boolean') db.settings.showJustDropped = s.showJustDropped;
      if (typeof s.showLimitedEdition === 'boolean') db.settings.showLimitedEdition = s.showLimitedEdition;
      if (typeof s.showTrustStrip === 'boolean') db.settings.showTrustStrip = s.showTrustStrip;
      if (typeof s.showStoreMapSection === 'boolean') db.settings.showStoreMapSection = s.showStoreMapSection;
      if (typeof s.codEnabled === 'boolean') db.settings.codEnabled = s.codEnabled;
      if (typeof s.bkashEnabled === 'boolean') db.settings.bkashEnabled = s.bkashEnabled;
      if (typeof s.nagadEnabled === 'boolean') db.settings.nagadEnabled = s.nagadEnabled;
      if (typeof s.rocketEnabled === 'boolean') db.settings.rocketEnabled = s.rocketEnabled;
      if (typeof s.upayEnabled === 'boolean') db.settings.upayEnabled = s.upayEnabled;
      if (typeof s.sslcommerzEnabled === 'boolean') db.settings.sslcommerzEnabled = s.sslcommerzEnabled;
      if (typeof s.bkashNumber === 'string') db.settings.bkashNumber = s.bkashNumber.trim().slice(0, 20);
      if (typeof s.nagadNumber === 'string') db.settings.nagadNumber = s.nagadNumber.trim().slice(0, 20);
      if (typeof s.rocketNumber === 'string') db.settings.rocketNumber = s.rocketNumber.trim().slice(0, 20);
      if (typeof s.upayNumber === 'string') db.settings.upayNumber = s.upayNumber.trim().slice(0, 20);
      if (typeof s.autoAssignDelivery === 'boolean') db.settings.autoAssignDelivery = s.autoAssignDelivery;
      if (typeof s.seoTitle === 'string') db.settings.seoTitle = s.seoTitle.trim().slice(0, 120);
      if (typeof s.seoDescription === 'string') db.settings.seoDescription = s.seoDescription.trim().slice(0, 320);
      if (typeof s.seoKeywords === 'string') {
        db.settings.seoKeywords = sanitizeSeoKeywords(s.seoKeywords);
      }
      if (typeof s.googleVerificationCode === 'string') {
        const raw = s.googleVerificationCode.trim();
        const sanitized = sanitizeVerificationToken(raw);
        if (raw && !sanitized) {
          return NextResponse.json({ error: 'Invalid Google verification code or meta tag.' }, { status: 400 });
        }
        db.settings.googleVerificationCode = sanitized;
      }
      if (typeof s.bingVerificationCode === 'string') {
        const raw = s.bingVerificationCode.trim();
        const sanitized = sanitizeVerificationToken(raw);
        if (raw && !sanitized) {
          return NextResponse.json({ error: 'Invalid Bing verification code or meta tag.' }, { status: 400 });
        }
        db.settings.bingVerificationCode = sanitized;
      }
      if (typeof s.yandexVerificationCode === 'string') {
        const raw = s.yandexVerificationCode.trim();
        const sanitized = sanitizeVerificationToken(raw);
        if (raw && !sanitized) {
          return NextResponse.json({ error: 'Invalid Yandex verification code or meta tag.' }, { status: 400 });
        }
        db.settings.yandexVerificationCode = sanitized;
      }
      if (typeof s.gaMeasurementId === 'string') {
        const raw = s.gaMeasurementId.trim();
        const sanitized = sanitizeGa4Id(raw);
        if (raw && !sanitized) {
          return NextResponse.json({ error: 'Invalid GA4 Measurement ID (expected G-XXXXXXXXXX).' }, { status: 400 });
        }
        db.settings.gaMeasurementId = sanitized;
      }
      if (typeof s.gtmId === 'string') {
        const raw = s.gtmId.trim();
        const sanitized = sanitizeGtmId(raw);
        if (raw && !sanitized) {
          return NextResponse.json({ error: 'Invalid GTM ID (expected GTM-XXXXXX).' }, { status: 400 });
        }
        db.settings.gtmId = sanitized;
      }
      if (typeof s.metaPixelId === 'string') {
        const raw = s.metaPixelId.trim();
        const sanitized = sanitizeMetaPixelId(raw);
        if (raw && !sanitized) {
          return NextResponse.json({ error: 'Invalid Meta Pixel ID (expected 10–18 digits).' }, { status: 400 });
        }
        db.settings.metaPixelId = sanitized;
      }
      if (typeof s.robotsIndexEnabled === 'boolean') {
        db.settings.robotsIndexEnabled = s.robotsIndexEnabled;
      }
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

  if (action === 'update_admin_pin') {
    if (!hasRole(user, ['super_admin', 'admin'])) {
      return NextResponse.json({ error: 'Admin authorization required.' }, { status: 403 });
    }
    const newPin = String(body.pin || '').trim();
    if (newPin.length < 4 || newPin.length > 64) {
      return NextResponse.json({ error: 'Passcode must be 4 to 64 characters.' }, { status: 400 });
    }
    const hash = hashPassword(newPin);
    db.adminClaimed = true;
    db.adminPinHash = hash;
    return NextResponse.json({ updated: true });
  }

  if (action === 'mark_message_replied') {
    const id = Number(body.id);
    const msg = db.customerMessages.find((m) => m.id === id);
    if (!msg) return NextResponse.json({ error: 'Message not found.' }, { status: 404 });
    msg.status = msg.status === 'replied' ? 'unread' : 'replied';
    return NextResponse.json({ customerMessage: msg });
  }

  if (action === 'delete_message') {
    const id = Number(body.id);
    const idx = db.customerMessages.findIndex((m) => m.id === id);
    if (idx < 0) return NextResponse.json({ error: 'Message not found.' }, { status: 404 });
    db.customerMessages.splice(idx, 1);
    return NextResponse.json({ deleted: true });
  }

  return NextResponse.json({ error: 'Unsupported management action.' }, { status: 400 });
}
