/**
 * Idempotent seed data: 5 categories, 20 dishes, 3 users, 8 tables, 2 coupons,
 * and a few reviews. Run as often as you like - upserts prevent duplicates.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const categories = [
  { name: "Starters", slug: "starters", description: "Small plates to begin", sortOrder: 1 },
  { name: "Mains", slug: "mains", description: "Comforting house favourites", sortOrder: 2 },
  { name: "Pizzas & Flatbreads", slug: "pizzas", description: "Wood-fired and crisp", sortOrder: 3 },
  { name: "Desserts", slug: "desserts", description: "Something sweet", sortOrder: 4 },
  { name: "Drinks", slug: "drinks", description: "Cool down or warm up", sortOrder: 5 },
];

const photo = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=700&q=80`;

const items = [
  { name: "Garlic Bread", price: 180, category: "starters", isVeg: true, tags: ["popular"], image: photo("photo-1573140247632-f8fd74997d5c"), description: "Oven-baked sourdough, garlic butter and herbs." },
  { name: "Crispy Calamari", price: 320, category: "starters", isVeg: false, tags: ["crispy"], image: photo("photo-1599487488170-d11ec9c172f0"), description: "Golden squid rings with lemon aioli." },
  { name: "Paneer Tikka", price: 280, category: "starters", isVeg: true, tags: ["vegetarian", "popular"], image: photo("photo-1631452180519-c014fe946bc7"), description: "Char-grilled paneer with mint chutney." },
  { name: "Chicken Wings", price: 340, category: "starters", isVeg: false, tags: ["spicy"], image: photo("photo-1608039755401-742074f0548d"), description: "Sticky buffalo wings with blue cheese dip." },
  { name: "Butter Chicken", price: 420, category: "mains", isVeg: false, tags: ["signature"], image: photo("photo-1603894584373-5ac82b2ae398"), description: "Tandoori chicken in a silky tomato gravy." },
  { name: "Paneer Butter Masala", price: 380, category: "mains", isVeg: true, tags: ["vegetarian"], image: photo("photo-1631452180539-96aca7d48617"), description: "Rich, creamy tomato sauce with soft paneer." },
  { name: "Grilled Salmon", price: 560, category: "mains", isVeg: false, tags: ["healthy"], image: photo("photo-1467003909585-2f8a72700288"), description: "Herb-crusted salmon with seasonal greens." },
  { name: "Vegetable Biryani", price: 340, category: "mains", isVeg: true, tags: ["vegetarian"], image: photo("photo-1563379091339-03b21ab4a4f8"), description: "Fragrant basmati rice, vegetables and saffron." },
  { name: "Margherita", price: 360, category: "pizzas", isVeg: true, tags: ["classic", "vegetarian"], image: photo("photo-1574071318508-1cdbab80d002"), description: "San Marzano tomato, mozzarella and basil." },
  { name: "Pepperoni", price: 460, category: "pizzas", isVeg: false, tags: ["popular"], image: photo("photo-1628840042765-356cda07504e"), description: "Loaded with pepperoni and extra cheese." },
  { name: "BBQ Chicken Pizza", price: 490, category: "pizzas", isVeg: false, tags: ["smoky"], image: photo("photo-1513104890138-7c749659a591"), description: "Smoky barbecue chicken, red onion and coriander." },
  { name: "Veggie Supreme", price: 420, category: "pizzas", isVeg: true, tags: ["vegetarian"], image: photo("photo-1565299624946-b28f40a0ae38"), description: "Peppers, olives, mushrooms and sweetcorn." },
  { name: "Tiramisu", price: 220, category: "desserts", isVeg: true, tags: ["popular"], image: photo("photo-1571877227200-a0d98ea607e9"), description: "Coffee-soaked layers and mascarpone cream." },
  { name: "Chocolate Lava Cake", price: 240, category: "desserts", isVeg: true, tags: ["warm"], image: photo("photo-1606313564200-e75d5e30476c"), description: "Warm chocolate cake with a molten centre." },
  { name: "Gulab Jamun", price: 180, category: "desserts", isVeg: true, tags: ["traditional"], image: photo("photo-1666190092508-abaffbf028bb"), description: "Soft milk dumplings in cardamom syrup." },
  { name: "Cheesecake", price: 260, category: "desserts", isVeg: true, tags: ["classic"], image: photo("photo-1533134242443-d4fd215305ad"), description: "Baked New York style cheesecake." },
  { name: "Mango Lassi", price: 140, category: "drinks", isVeg: true, tags: ["cool"], image: photo("photo-1556797841-1b5c9c1a5be5"), description: "Creamy yoghurt and ripe mango." },
  { name: "Cold Coffee", price: 160, category: "drinks", isVeg: true, tags: ["popular"], image: photo("photo-1461023058943-07fcbe16d735"), description: "Double-shot espresso with chilled milk." },
  { name: "Fresh Lemonade", price: 120, category: "drinks", isVeg: true, tags: ["refreshing"], image: photo("photo-1513558161293-cdaf765ed2fd"), description: "Hand-squeezed lemons and mint." },
  { name: "Masala Chai", price: 100, category: "drinks", isVeg: true, tags: ["warm"], image: photo("photo-1571934811356-5cc061b6821f"), description: "Spiced tea brewed with milk." },
];

async function main() {
  for (const [index, category] of categories.entries()) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: category,
      create: { ...category, sortOrder: category.sortOrder ?? index },
    });
  }

  const savedCategories = await prisma.category.findMany();
  const bySlug = new Map(savedCategories.map((category) => [category.slug, category.id]));

  for (const [index, item] of items.entries()) {
    await prisma.menuItem.upsert({
      where: { id: `menu-${index + 1}` },
      update: {
        name: item.name,
        description: item.description,
        price: item.price,
        image: item.image,
        isVeg: item.isVeg,
        tags: item.tags,
        featured: index < 6,
        categoryId: bySlug.get(item.category)!,
      },
      create: {
        id: `menu-${index + 1}`,
        name: item.name,
        description: item.description,
        price: item.price,
        image: item.image,
        isVeg: item.isVeg,
        tags: item.tags,
        featured: index < 6,
        categoryId: bySlug.get(item.category)!,
      },
    });
  }

  const hash = (password: string) => bcrypt.hash(password, 10);
  const accounts = [
    { id: "user-admin", name: "Aarav Admin", email: "admin@saffronstone.com", password: "Admin@123", role: "ADMIN" as const },
    { id: "user-kitchen", name: "Meera Kitchen", email: "kitchen@saffronstone.com", password: "Kitchen@123", role: "STAFF" as const },
    { id: "user-customer", name: "Riya Customer", email: "customer@saffronstone.com", password: "Customer@123", role: "CUSTOMER" as const },
  ];
  for (const account of accounts) {
    await prisma.user.upsert({
      where: { email: account.email },
      update: { name: account.name, role: account.role, passwordHash: await hash(account.password) },
      create: {
        id: account.id,
        name: account.name,
        email: account.email,
        passwordHash: await hash(account.password),
        role: account.role,
      },
    });
  }

  for (let number = 1; number <= 8; number += 1) {
    await prisma.table.upsert({
      where: { number },
      update: {},
      create: { number, seats: number <= 4 ? 2 : 4, location: number <= 4 ? "Window side" : "Main hall" },
    });
  }

  for (const coupon of [
    { code: "WELCOME10", description: "10% off your first order", type: "PERCENT" as const, value: 10, minOrder: 200 },
    { code: "FLAT50", description: "Rs. 50 off orders above Rs. 300", type: "FIXED" as const, value: 50, minOrder: 300 },
  ]) {
    await prisma.coupon.upsert({
      where: { code: coupon.code },
      update: coupon,
      create: { ...coupon, active: true },
    });
  }

  const customer = await prisma.user.findUniqueOrThrow({ where: { email: "customer@saffronstone.com" } });
  for (const [index, review] of [
    { rating: 5, comment: "The butter chicken is unreal. Fast delivery too!", menuItemId: "menu-5" },
    { rating: 4, comment: "Loved the margherita — crisp base and fresh basil.", menuItemId: "menu-9" },
    { rating: 5, comment: "Tiramisu is a must-order.", menuItemId: "menu-13" },
  ].entries()) {
    await prisma.review.upsert({
      where: { id: `review-${index + 1}` },
      update: review,
      create: { id: `review-${index + 1}`, ...review, userId: customer.id },
    });
  }

  console.log("Seed complete: 5 categories, 20 items, 3 users, 8 tables, 2 coupons, 3 reviews.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
