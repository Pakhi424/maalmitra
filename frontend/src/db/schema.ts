import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  integer,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// USERS
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 150 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// BUSINESSES
export const businesses = pgTable("businesses", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  businessType: varchar("business_type", { length: 100 }),
  location: varchar("location", { length: 200 }),
  preferredLanguage: varchar("preferred_language", { length: 20 })
    .default("hi-IN")
    .notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// BUSINESS MEMBERS
export const businessMembers = pgTable("business_members", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  businessId: uuid("business_id")
    .references(() => businesses.id, { onDelete: "cascade" })
    .notNull(),
  role: varchar("role", { length: 30 }).default("owner").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("business_members_user_business_idx")
    .on(table.userId, table.businessId),
  index("business_members_user_idx").on(table.userId),
]);

// SUPPLIERS
export const suppliers = pgTable("suppliers", {
  id: uuid("id").defaultRandom().primaryKey(),
  businessId: uuid("business_id")
    .references(() => businesses.id)
    ,
  name: varchar("name", { length: 150 }).notNull(),
  phone: varchar("phone", { length: 20 }),
  address: text("address"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("suppliers_business_idx").on(table.businessId),
]);

// PRODUCTS / INVENTORY
export const products = pgTable("products", {
  id: uuid("id").defaultRandom().primaryKey(),
  businessId: uuid("business_id")
    .references(() => businesses.id, { onDelete: "cascade" })
    .notNull(),
  preferredSupplierId: uuid("preferred_supplier_id")
    .references(() => suppliers.id),
  name: varchar("name", { length: 150 }).notNull(),
  category: varchar("category", { length: 100 }),
  unit: varchar("unit", { length: 40 }).notNull(),
  currentStock: numeric("current_stock", { precision: 14, scale: 3 })
    .default("0")
    .notNull(),
  minimumStock: numeric("minimum_stock", { precision: 14, scale: 3 })
    .default("0")
    .notNull(),
  purchasePrice: numeric("purchase_price", { precision: 12, scale: 2 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("products_business_idx").on(table.businessId),
  uniqueIndex("products_business_name_unit_idx")
    .on(table.businessId, table.name, table.unit),
]);

// PURCHASE ORDERS
export const purchaseOrders = pgTable("purchase_orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  businessId: uuid("business_id")
    .references(() => businesses.id),
  orderNumber: varchar("order_number", { length: 50 }).notNull().unique(),
  supplierId: uuid("supplier_id")
    .references(() => suppliers.id)
    .notNull(),
  status: varchar("status", { length: 30 }).default("pending").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("purchase_orders_supplier_idx").on(table.supplierId),
  index("purchase_orders_business_idx").on(table.businessId),
]);

// PURCHASE ORDER ITEMS
export const purchaseOrderItems = pgTable("purchase_order_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id")
    .references(() => purchaseOrders.id, { onDelete: "cascade" })
    .notNull(),
  productId: uuid("product_id")
    .references(() => products.id),
  productName: varchar("product_name", { length: 150 }).notNull(),
  unit: varchar("unit", { length: 40 }).default("pieces").notNull(),
  orderedQuantity: integer("ordered_quantity").notNull(),
  agreedUnitPrice: numeric("agreed_unit_price", {
    precision: 12,
    scale: 2,
  }).notNull(),
});

// DELIVERIES
export const deliveries = pgTable("deliveries", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id")
    .references(() => purchaseOrders.id)
    .notNull(),
  receivedAt: timestamp("received_at").defaultNow().notNull(),
  notes: text("notes"),
});

// DELIVERY ITEMS
export const deliveryItems = pgTable("delivery_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  deliveryId: uuid("delivery_id")
    .references(() => deliveries.id, { onDelete: "cascade" })
    .notNull(),
  orderItemId: uuid("order_item_id")
    .references(() => purchaseOrderItems.id)
    .notNull(),
  receivedQuantity: integer("received_quantity").notNull(),
  damagedQuantity: integer("damaged_quantity").default(0).notNull(),
});

// INVOICES
export const invoices = pgTable("invoices", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id")
    .references(() => purchaseOrders.id)
    .notNull(),
  invoiceNumber: varchar("invoice_number", { length: 100 }),
  invoiceDate: timestamp("invoice_date").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// INVOICE ITEMS
export const invoiceItems = pgTable("invoice_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  invoiceId: uuid("invoice_id")
    .references(() => invoices.id, { onDelete: "cascade" })
    .notNull(),
  orderItemId: uuid("order_item_id")
    .references(() => purchaseOrderItems.id)
    .notNull(),
  billedQuantity: integer("billed_quantity").notNull(),
  billedUnitPrice: numeric("billed_unit_price", {
    precision: 12,
    scale: 2,
  }).notNull(),
});