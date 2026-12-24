-- =============================================================================
-- Sample Seed Data: Bocca Cafe, Bhubaneswar, Odisha (INR)
-- Plus a second sample restaurant to test multi-tenant RLS isolation.
-- =============================================================================

insert into public.restaurants (id, slug, name, logo_url, theme_colors, history_text, address, phone, currency)
values (
  '11111111-1111-4111-8111-111111111111',
  'bocca-cafe-bhubaneswar',
  'Bocca Cafe',
  'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=200&auto=format&fit=crop&q=70',
  jsonb_build_object(
    'primary', '#5C3A21',
    'secondary', '#B85D3B',
    'accent', '#D97706',
    'background', '#FAF5EE',
    'surface', '#FFFFFF',
    'text', '#2A1B12'
  ),
  'Founded in Kharvela Nagar, Bhubaneswar, Bocca Cafe is Odisha''s beloved pioneer cafe blending European coffeehouse warmth, wood-fired comfort food, and slow unhurried conversations since 2013.',
  'Plot 12, Janpath, Kharvela Nagar, Bhubaneswar, Odisha 751001',
  '+91 674 253 1013',
  'INR'
),
(
  '22222222-2222-4222-8222-222222222222',
  'kalinga-roast-demo',
  'Kalinga Roast House',
  null,
  jsonb_build_object(
    'primary', '#1E3A2F',
    'secondary', '#3E6B58',
    'accent', '#C9973B',
    'background', '#F4F7F5',
    'surface', '#FFFFFF',
    'text', '#16241E'
  ),
  'Second restaurant seed used exclusively to verify multi-tenant RLS isolation.',
  'Patia, Bhubaneswar, Odisha 751024',
  '+91 674 272 0000',
  'INR'
)
on conflict (id) do nothing;

-- Tables for Bocca Cafe (T1..T8)
insert into public.tables (restaurant_id, table_number, label, capacity)
values
  ('11111111-1111-4111-8111-111111111111', '1', 'Window Nook 1', 2),
  ('11111111-1111-4111-8111-111111111111', '2', 'Window Nook 2', 2),
  ('11111111-1111-4111-8111-111111111111', '3', 'Book Wall 3', 4),
  ('11111111-1111-4111-8111-111111111111', '4', 'Book Wall 4', 4),
  ('11111111-1111-4111-8111-111111111111', '5', 'Courtyard 5', 4),
  ('11111111-1111-4111-8111-111111111111', '6', 'Courtyard 6', 6),
  ('11111111-1111-4111-8111-111111111111', '7', 'Balcony 7', 2),
  ('11111111-1111-4111-8111-111111111111', '8', 'Lounge 8', 6)
on conflict (restaurant_id, table_number) do nothing;

-- Menu items for Bocca Cafe (prices in INR)
insert into public.menu_items (restaurant_id, name, price, section, section_order, sort_order, photo_url, description, is_veg, available, todays_special)
values
  -- Breakfast
  ('11111111-1111-4111-8111-111111111111', 'Classic Butter Croissant', 145, 'Breakfast', 1, 1, 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400&auto=format&fit=crop&q=70', 'Flaky, golden-baked French butter croissant served warm with preserve.', true, true, false),
  ('11111111-1111-4111-8111-111111111111', 'Avocado Sourdough Toast', 260, 'Breakfast', 1, 2, 'https://images.unsplash.com/photo-1541519227354-08fa5d50c44d?w=400&auto=format&fit=crop&q=70', 'Smashed Hass avocado, cherry tomatoes, chilli flakes and lime on sourdough.', true, true, true),
  ('11111111-1111-4111-8111-111111111111', 'Bocca English Breakfast', 340, 'Breakfast', 1, 3, 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?w=400&auto=format&fit=crop&q=70', 'Eggs to order, sourdough toast, grilled tomato, sautéed mushrooms and hash brown.', false, true, false),

  -- Mains & Lunch
  ('11111111-1111-4111-8111-111111111111', 'Margherita Wood-Fired Pizza', 360, 'Mains & Lunch', 2, 1, 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=400&auto=format&fit=crop&q=70', 'San Marzano tomato sauce, fresh buffalo mozzarella, and sweet basil leaves.', true, true, true),
  ('11111111-1111-4111-8111-111111111111', 'Penne Alfredo Pasta', 320, 'Mains & Lunch', 2, 2, 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=400&auto=format&fit=crop&q=70', 'Creamy parmesan and roasted garlic sauce with herbs and garlic bread.', true, true, false),
  ('11111111-1111-4111-8111-111111111111', 'Penne Arrabiata', 310, 'Mains & Lunch', 2, 3, 'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?w=400&auto=format&fit=crop&q=70', 'Spiced tomato sauce with olives, garlic and fresh basil.', true, true, false),
  ('11111111-1111-4111-8111-111111111111', 'Smoked Chicken Wood-Fired Pizza', 450, 'Mains & Lunch', 2, 4, 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&auto=format&fit=crop&q=70', 'Wood-fired crust topped with smoky grilled chicken, jalapeños and mozzarella.', false, true, false),

  -- Snacks
  ('11111111-1111-4111-8111-111111111111', 'Peri-Peri Loaded Fries', 210, 'Snacks', 3, 1, 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=400&auto=format&fit=crop&q=70', 'Crispy golden fries tossed in peri-peri spice with cheesy dip.', true, true, false),
  ('11111111-1111-4111-8111-111111111111', 'Grilled Pesto Paneer Sandwich', 250, 'Snacks', 3, 2, 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=400&auto=format&fit=crop&q=70', 'House basil pesto, grilled cottage cheese, and melted cheddar in panini.', true, true, false),
  ('11111111-1111-4111-8111-111111111111', 'Crispy Chicken Burger', 290, 'Snacks', 3, 3, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&auto=format&fit=crop&q=70', 'Crunchy spiced chicken patty, slaw, and smoky house mayo on brioche.', false, false, false),

  -- Drinks
  ('11111111-1111-4111-8111-111111111111', 'Bocca Signature Cold Coffee', 195, 'Drinks', 4, 1, 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=400&auto=format&fit=crop&q=70', 'Rich double-espresso cold coffee blended silky smooth with chilled milk.', true, true, true),
  ('11111111-1111-4111-8111-111111111111', 'Classic Cappuccino', 165, 'Drinks', 4, 2, 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=400&auto=format&fit=crop&q=70', 'Velvety micro-foam poured over freshly pulled Arabica espresso.', true, true, false),
  ('11111111-1111-4111-8111-111111111111', 'Peach Iced Tea', 175, 'Drinks', 4, 3, 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=400&auto=format&fit=crop&q=70', 'Brewed Assam black tea shaken over ice with white peach syrup and mint.', true, true, false),

  -- Desserts
  ('11111111-1111-4111-8111-111111111111', 'Blueberry Cheesecake', 240, 'Desserts', 5, 1, 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=400&auto=format&fit=crop&q=70', 'Creamy baked cheesecake crowned with tangy wild blueberry compote.', true, true, true),
  ('11111111-1111-4111-8111-111111111111', 'Warm Chocolate Walnut Brownie', 190, 'Desserts', 5, 2, 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=400&auto=format&fit=crop&q=70', 'Fudgy dark chocolate brownie with toasted walnuts.', true, true, false)
;

-- Note: Create staff auth accounts in Supabase Auth Dashboard, then link them like:
-- insert into public.staff (user_id, restaurant_id, full_name, email, role) values
--   ('<OWNER_AUTH_UID>', '11111111-1111-4111-8111-111111111111', 'Bocca Owner', 'owner@boccacafe.in', 'owner'),
--   ('<KITCHEN_AUTH_UID>', '11111111-1111-4111-8111-111111111111', 'Chef Aarav', 'kitchen@boccacafe.in', 'kitchen'),
--   ('<WAITER_AUTH_UID>', '11111111-1111-4111-8111-111111111111', 'Riya (Waiter)', 'waiter@boccacafe.in', 'waiter');
