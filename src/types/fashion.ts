export type Lang = 'en' | 'bn';

export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'delivery_manager'
  | 'delivery_staff'
  | 'customer';

export type AudienceType = 'men' | 'women' | 'kids' | 'boys' | 'girls' | 'unisex';

export type ChildSize = '2Y' | '3Y' | '4Y' | '5Y' | '6Y';
export type AdultSize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'XXXL';
export type FashionSize = ChildSize | AdultSize;

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'packed'
  | 'ready_for_shipment'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'returned'
  | 'refunded';

export type PaymentMethod = 'cod' | 'bkash' | 'nagad' | 'rocket' | 'upay' | 'sslcommerz';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface ProfileUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  avatarUrl: string;
  preferredLang: Lang;
  role: UserRole;
  status: 'active' | 'suspended';
  createdAt: string;
}

export interface Address {
  id: number;
  userId: string;
  label: string;
  recipientName: string;
  phone: string;
  district: string;
  area: string;
  addressLine: string;
  postalCode: string;
  instructions: string;
  isDefault: boolean;
}

export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  nameBn: string;
  slug: string;
  description: string;
  imageUrl: string;
  audience: 'all' | 'men' | 'women' | 'kids' | 'boys' | 'girls';
  sortOrder: number;
  isActive: boolean;
}

export interface ProductImage {
  id: number;
  productId: number;
  imageUrl: string;
  altText: string;
  sortOrder: number;
}

export interface ProductVariant {
  id: number;
  productId: number;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  priceAdjustment: number;
  stockQuantity: number;
  lowStockThreshold: number;
  isActive: boolean;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  nameBn: string;
  slug: string;
  shortDescription: string;
  description: string;
  mainImageUrl: string;
  galleryImages: ProductImage[];
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  subcategory: string;
  audience: AudienceType;
  gender: 'men' | 'women' | 'boys' | 'girls' | 'unisex';
  originalPrice: number;
  discountedPrice: number | null;
  discountPercentage: number;
  material: string;
  brand: string;
  tags: string[];
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isTrending: boolean;
  isPublished: boolean;
  seoTitle: string;
  seoDescription: string;
  ratingAvg: number;
  reviewCount: number;
  soldCount: number;
  variants: ProductVariant[];
  createdAt: string;
}

export interface CartItem {
  id: string;
  productId: number;
  variantId: number;
  productName: string;
  productNameBn: string;
  productSlug: string;
  imageUrl: string;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  unitPrice: number;
  originalPrice: number;
  quantity: number;
  maxStock: number;
}

export interface ShippingZone {
  id: number;
  code: string;
  name: string;
  nameBn: string;
  zoneType: 'inside_dhaka' | 'outside_dhaka' | 'express_dhaka' | 'custom';
  districts: string[];
  chargeBdt: number;
  freeShippingMinBdt: number;
  estimatedDays: string;
  isActive: boolean;
}

export interface Coupon {
  id: number;
  code: string;
  title: string;
  titleBn: string;
  discountType: 'percentage' | 'fixed' | 'free_shipping';
  discountValue: number;
  minPurchaseBdt: number;
  maxDiscountBdt: number;
  firstOrderOnly: boolean;
  categoryId: number | null;
  productId: number | null;
  startsAt: string | null;
  expiresAt: string | null;
  usageLimit: number;
  perCustomerLimit: number;
  usedCount: number;
  isActive: boolean;
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number;
  variantId: number;
  sku: string;
  productName: string;
  productSlug: string;
  imageUrl: string;
  size: string;
  color: string;
  unitPriceBdt: number;
  quantity: number;
  lineTotalBdt: number;
}

export interface OrderStatusHistoryItem {
  id: number;
  orderId: number;
  status: OrderStatus;
  note: string;
  changedBy: string | null;
  createdAt: string;
}

export interface PaymentRecord {
  id: number;
  orderId: number;
  provider: PaymentMethod;
  transactionId: string;
  amountBdt: number;
  currency: 'BDT';
  status: 'pending' | 'initiated' | 'verified' | 'failed' | 'refunded';
  isSandbox: boolean;
  senderNumber?: string;
  verifiedAt: string | null;
  createdAt: string;
}

export interface DeliveryStaff {
  id: number;
  userId: string;
  fullName: string;
  phone: string;
  email: string;
  vehicleType: string;
  nidNumber: string;
  assignedZone: string;
  isAvailable: boolean;
  status: 'active' | 'inactive' | 'suspended';
  activeDeliveriesCount: number;
  totalDeliveries: number;
  onTimeRate: number;
}

export interface DeliveryAssignment {
  id: number;
  orderId: number;
  staffId: number;
  staffName: string;
  staffPhone: string;
  vehicleType: string;
  assignmentMode: 'auto' | 'manual';
  status: 'assigned' | 'picked_up' | 'out_for_delivery' | 'delivered' | 'failed' | 'returned';
  courierProvider: string;
  consignmentId: string;
  proofNote: string;
  assignedAt: string;
  pickedUpAt: string | null;
  deliveredAt: string | null;
}

export interface Order {
  id: number;
  orderNumber: string;
  trackingToken: string;
  userId: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  district: string;
  area: string;
  deliveryAddress: string;
  deliveryInstructions: string;
  shippingZoneId: number | null;
  shippingZoneName: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  subtotalBdt: number;
  discountBdt: number;
  couponCode: string;
  deliveryChargeBdt: number;
  totalBdt: number;
  status: OrderStatus;
  cancelReason: string;
  items: OrderItem[];
  history: OrderStatusHistoryItem[];
  payment: PaymentRecord | null;
  deliveryAssignment: DeliveryAssignment | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductReview {
  id: number;
  productId: number;
  productName?: string;
  userId: string | null;
  orderId: number | null;
  reviewerName: string;
  rating: number;
  title: string;
  comment: string;
  imageUrls?: string[];
  isVerifiedPurchase: boolean;
  isApproved: boolean;
  createdAt: string;
}

export interface Banner {
  id: number;
  placement: 'hero' | 'announcement' | 'promotional' | 'seasonal';
  title: string;
  titleBn: string;
  subtitle: string;
  subtitleBn: string;
  ctaLabel: string;
  ctaLabelBn: string;
  ctaHref: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface NotificationItem {
  id: number;
  userId: string | null;
  targetRole: string;
  title: string;
  message: string;
  type: string;
  relatedOrderId: number | null;
  isRead: boolean;
  createdAt: string;
}

export interface ReturnRequest {
  id: number;
  orderId: number;
  userId: string | null;
  orderNumber: string;
  reason: string;
  resolutionType: 'refund' | 'exchange';
  status: 'requested' | 'approved' | 'picked_up' | 'completed' | 'rejected';
  adminNote: string;
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: number;
  email: string;
  status: 'subscribed' | 'unsubscribed';
  subscribedAt: string;
}

export interface StoreSettings {
  brandName: string;
  tagline: string;
  taglineBn: string;
  defaultLang: Lang;
  supportEmail: string;
  supportPhone: string;
  whatsappNumber: string;
  messengerHandle: string;
  storeAddress: string;
  storeAddressBn: string;
  storeHours: string;
  storeHoursBn: string;
  storeLat: number;
  storeLng: number;
  storeMapLabel: string;
  storeMapLabelBn: string;
  announcementEnabled: boolean;
  announcementText: string;
  announcementTextBn: string;
  homeGridLimit: number;
  showSeasonalCarousel: boolean;
  showOutfitInspiration: boolean;
  showJustDropped: boolean;
  showLimitedEdition: boolean;
  showTrustStrip: boolean;
  showStoreMapSection: boolean;
  codEnabled: boolean;
  bkashEnabled: boolean;
  nagadEnabled: boolean;
  rocketEnabled: boolean;
  upayEnabled: boolean;
  sslcommerzEnabled: boolean;
  bkashNumber: string;
  nagadNumber: string;
  rocketNumber: string;
  upayNumber: string;
  autoAssignDelivery: boolean;
  seoTitle: string;
  seoDescription: string;
  seoKeywords?: string;
  googleVerificationCode?: string;
  bingVerificationCode?: string;
  yandexVerificationCode?: string;
  gaMeasurementId?: string;
  gtmId?: string;
  metaPixelId?: string;
  robotsIndexEnabled?: boolean;
}

export interface CustomerMessage {
  id: number;
  name: string;
  phone: string;
  email: string;
  topic: string;
  message: string;
  deliveryArea: string;
  status: 'unread' | 'replied';
  createdAt: string;
}

export type WebhookEventType =
  | 'order.created'
  | 'order.status_changed'
  | 'customer.message'
  | 'product.low_stock'
  | 'test.ping';

export interface ApiKeyRecord {
  id: number;
  name: string;
  prefix: string;
  keyHash: string;
  scopes: Array<'read:catalog' | 'read:orders' | 'write:orders' | 'write:webhooks'>;
  isActive: boolean;
  requestCount: number;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface WebhookEndpoint {
  id: number;
  name: string;
  url: string;
  secret: string;
  events: WebhookEventType[];
  isActive: boolean;
  lastStatus: number | null;
  lastTriggeredAt: string | null;
  createdAt: string;
}

export interface WebhookDeliveryLog {
  id: number;
  webhookId: number;
  webhookName: string;
  event: WebhookEventType;
  targetUrl: string;
  success: boolean;
  statusCode: number | null;
  durationMs: number;
  responseSnippet: string;
  createdAt: string;
}

export interface CourierIntegrationConfig {
  provider: 'steadfast' | 'pathao' | 'redx';
  displayName: string;
  enabled: boolean;
  sandbox: boolean;
  merchantCode: string;
  pickupHub: string;
  autoSyncOnShip: boolean;
}

export interface SmtpIntegrationConfig {
  enabled: boolean;
  provider: 'custom' | 'gmail' | 'brevo' | 'zoho' | 'mailgun' | 'resend';
  host: string;
  port: number;
  secure: boolean;
  username: string;
  passwordEncrypted: string | null;
  fromName: string;
  fromEmail: string;
  adminAlertEmail: string;
  notifyOnOrder: boolean;
  notifyOnMessage: boolean;
  lastTestedAt: string | null;
  lastTestStatus: 'ok' | 'error' | null;
  lastTestMessage: string | null;
  updatedAt: string | null;
}

export interface SmtpDeliveryLog {
  id: number;
  kind: 'test' | 'order_admin' | 'order_customer' | 'contact_admin';
  to: string;
  subject: string;
  success: boolean;
  messageId: string | null;
  error: string | null;
  durationMs: number;
  createdAt: string;
}

export type TrafficSourceType = 'direct' | 'organic' | 'social' | 'campaign' | 'referral';
export type DeviceType = 'mobile' | 'desktop' | 'tablet';

export interface SiteAnalyticsDailyBucket {
  date: string; // YYYY-MM-DD
  pageViews: number;
  productViews: number;
  uniqueHashes: string[]; // SHA-256 truncated daily visitor hashes (no raw IP/PII)
  sources: Record<TrafficSourceType, number>;
  devices: Record<DeviceType, number>;
  pages: Record<string, number>;
  products: Record<string, number>; // product slug -> view count
  searches: Record<string, number>; // normalized query -> count
}

export interface SiteAnalyticsState {
  totalPageViews: number;
  totalProductViews: number;
  daily: Record<string, SiteAnalyticsDailyBucket>;
  updatedAt: string | null;
}

