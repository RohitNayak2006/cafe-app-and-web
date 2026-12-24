import type { Page, Route, WebSocketRoute } from '@playwright/test';
import type {
  BillRow,
  ComplaintRow,
  CouponRow,
  CustomerRow,
  MenuItemRow,
  OrderItemRow,
  OrderRow,
  OrderStatus,
  PaymentMethod,
  RestaurantRow,
  ServiceRequestReason,
  ServiceRequestRow,
  ServiceRequestStatus,
  TableRow,
} from '../../src/types/database';

export const BOCCA_RESTAURANT_ID = '11111111-1111-4111-8111-111111111111';
export const MOCK_OTP_CODE = '123456';

interface MockUser {
  id: string;
  aud: string;
  role: string;
  email: string;
  email_confirmed_at: string;
  created_at: string;
  updated_at: string;
  app_metadata: Record<string, unknown>;
  user_metadata: Record<string, unknown>;
}

interface RealtimeBinding {
  id: number;
  event: string;
  schema: string;
  table: string;
  filter?: string;
}

interface JoinedChannel {
  ws: WebSocketRoute;
  joinRef: string | null;
  topic: string;
  isArrayProtocol: boolean;
  bindings: RealtimeBinding[];
}

export interface SupabaseMockOptions {
  latencyMs?: number;
  blockExternalImages?: boolean;
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8')
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function createMockJwt(user: MockUser): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      role: 'authenticated',
      aud: 'authenticated',
      exp: Math.floor(Date.now() / 1000) + 3600 * 24,
    })
  );
  return `${header}.${payload}.mock-signature`;
}

function decodeJwtSub(authHeader: string | undefined): string | null {
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  const parts = token.split('.');
  if (parts.length < 2) return null;
  try {
    const padded = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = Buffer.from(padded, 'base64').toString('utf8');
    const parsed = JSON.parse(json) as { sub?: string };
    return typeof parsed.sub === 'string' ? parsed.sub : null;
  } catch {
    return null;
  }
}

function normalizePhoneSql(raw: string | null | undefined): string | null {
  if (!raw || raw.trim() === '') return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 0) {
    throw new Error('INVALID_PHONE: Enter a valid 10-digit mobile number.');
  }
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) {
    return `+91${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return `+${digits}`;
  throw new Error('INVALID_PHONE: Enter a valid 10-digit mobile number.');
}

function createInitialRestaurant(): RestaurantRow {
  const now = '2026-12-24T07:00:00.000Z';
  return {
    id: BOCCA_RESTAURANT_ID,
    slug: 'bocca-cafe-bhubaneswar',
    name: 'Bocca Cafe',
    logo_url:
      'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=200&auto=format&fit=crop&q=70',
    theme_colors: {
      primary: '#5C3A21',
      secondary: '#B85D3B',
      accent: '#D97706',
      background: '#FAF5EE',
      surface: '#FFFFFF',
      text: '#2A1B12',
    },
    history_text:
      "Founded in Kharvela Nagar, Bhubaneswar, Bocca Cafe is Odisha's beloved pioneer cafe blending European coffeehouse warmth, wood-fired comfort food, and slow unhurried conversations since 2013.",
    address: 'Plot 12, Janpath, Kharvela Nagar, Bhubaneswar, Odisha 751001',
    phone: '+91 674 253 1013',
    currency: 'INR',
    created_at: now,
    updated_at: now,
  };
}

function createInitialTables(): TableRow[] {
  const now = '2026-12-24T07:00:00.000Z';
  const defs: Array<[string, string, number]> = [
    ['1', 'Window Nook 1', 2],
    ['2', 'Window Nook 2', 2],
    ['3', 'Book Wall 3', 4],
    ['4', 'Book Wall 4', 4],
    ['5', 'Courtyard 5', 4],
    ['6', 'Courtyard 6', 6],
    ['7', 'Balcony 7', 2],
    ['8', 'Lounge 8', 6],
  ];
  return defs.map(([num, label, capacity]) => ({
    id: `20000000-0000-4000-8000-00000000000${num}`,
    restaurant_id: BOCCA_RESTAURANT_ID,
    table_number: num,
    label,
    capacity,
    active: true,
    created_at: now,
  }));
}

function createInitialMenuItems(): MenuItemRow[] {
  const now = '2026-12-24T07:00:00.000Z';
  const rows: Array<Omit<MenuItemRow, 'id' | 'restaurant_id' | 'created_at' | 'updated_at'>> = [
    // Breakfast (1)
    {
      name: 'Classic Butter Croissant',
      price: 145,
      section: 'Breakfast',
      section_order: 1,
      sort_order: 1,
      photo_url:
        'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400&auto=format&fit=crop&q=70',
      description: 'Flaky, golden-baked French butter croissant served warm with preserve.',
      is_veg: true,
      available: true,
      todays_special: false,
    },
    {
      name: 'Avocado Sourdough Toast',
      price: 260,
      section: 'Breakfast',
      section_order: 1,
      sort_order: 2,
      photo_url:
        'https://images.unsplash.com/photo-1541519227354-08fa5d50c44d?w=400&auto=format&fit=crop&q=70',
      description: 'Smashed Hass avocado, cherry tomatoes, chilli flakes and lime on sourdough.',
      is_veg: true,
      available: true,
      todays_special: true,
    },
    {
      name: 'Bocca English Breakfast',
      price: 340,
      section: 'Breakfast',
      section_order: 1,
      sort_order: 3,
      photo_url:
        'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?w=400&auto=format&fit=crop&q=70',
      description: 'Eggs to order, sourdough toast, grilled tomato, sautéed mushrooms and hash brown.',
      is_veg: false,
      available: true,
      todays_special: false,
    },
    // Mains & Lunch (2)
    {
      name: 'Margherita Wood-Fired Pizza',
      price: 360,
      section: 'Mains & Lunch',
      section_order: 2,
      sort_order: 1,
      photo_url:
        'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=400&auto=format&fit=crop&q=70',
      description: 'San Marzano tomato sauce, fresh buffalo mozzarella, and sweet basil leaves.',
      is_veg: true,
      available: true,
      todays_special: true,
    },
    {
      name: 'Penne Alfredo Pasta',
      price: 320,
      section: 'Mains & Lunch',
      section_order: 2,
      sort_order: 2,
      photo_url:
        'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=400&auto=format&fit=crop&q=70',
      description: 'Creamy parmesan and roasted garlic sauce with herbs and garlic bread.',
      is_veg: true,
      available: true,
      todays_special: false,
    },
    {
      name: 'Penne Arrabiata',
      price: 310,
      section: 'Mains & Lunch',
      section_order: 2,
      sort_order: 3,
      photo_url:
        'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?w=400&auto=format&fit=crop&q=70',
      description: 'Spiced tomato sauce with olives, garlic and fresh basil.',
      is_veg: true,
      available: true,
      todays_special: false,
    },
    {
      name: 'Smoked Chicken Wood-Fired Pizza',
      price: 450,
      section: 'Mains & Lunch',
      section_order: 2,
      sort_order: 4,
      photo_url:
        'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&auto=format&fit=crop&q=70',
      description: 'Wood-fired crust topped with smoky grilled chicken, jalapeños and mozzarella.',
      is_veg: false,
      available: true,
      todays_special: false,
    },
    // Snacks (3)
    {
      name: 'Peri-Peri Loaded Fries',
      price: 210,
      section: 'Snacks',
      section_order: 3,
      sort_order: 1,
      photo_url:
        'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=400&auto=format&fit=crop&q=70',
      description: 'Crispy golden fries tossed in peri-peri spice with cheesy dip.',
      is_veg: true,
      available: true,
      todays_special: false,
    },
    {
      name: 'Grilled Pesto Paneer Sandwich',
      price: 250,
      section: 'Snacks',
      section_order: 3,
      sort_order: 2,
      photo_url:
        'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=400&auto=format&fit=crop&q=70',
      description: 'House basil pesto, grilled cottage cheese, and melted cheddar in panini.',
      is_veg: true,
      available: true,
      todays_special: false,
    },
    {
      name: 'Crispy Chicken Burger',
      price: 290,
      section: 'Snacks',
      section_order: 3,
      sort_order: 3,
      photo_url:
        'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&auto=format&fit=crop&q=70',
      description: 'Crunchy spiced chicken patty, slaw, and smoky house mayo on brioche.',
      is_veg: false,
      available: false,
      todays_special: false,
    },
    // Drinks (4)
    {
      name: 'Bocca Signature Cold Coffee',
      price: 195,
      section: 'Drinks',
      section_order: 4,
      sort_order: 1,
      photo_url:
        'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=400&auto=format&fit=crop&q=70',
      description: 'Rich double-espresso cold coffee blended silky smooth with chilled milk.',
      is_veg: true,
      available: true,
      todays_special: true,
    },
    {
      name: 'Classic Cappuccino',
      price: 165,
      section: 'Drinks',
      section_order: 4,
      sort_order: 2,
      photo_url:
        'https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=400&auto=format&fit=crop&q=70',
      description: 'Velvety micro-foam poured over freshly pulled Arabica espresso.',
      is_veg: true,
      available: true,
      todays_special: false,
    },
    {
      name: 'Peach Iced Tea',
      price: 175,
      section: 'Drinks',
      section_order: 4,
      sort_order: 3,
      photo_url:
        'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=400&auto=format&fit=crop&q=70',
      description: 'Brewed Assam black tea shaken over ice with white peach syrup and mint.',
      is_veg: true,
      available: true,
      todays_special: false,
    },
    // Desserts (5)
    {
      name: 'Blueberry Cheesecake',
      price: 240,
      section: 'Desserts',
      section_order: 5,
      sort_order: 1,
      photo_url:
        'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=400&auto=format&fit=crop&q=70',
      description: 'Creamy baked cheesecake crowned with tangy wild blueberry compote.',
      is_veg: true,
      available: true,
      todays_special: true,
    },
    {
      name: 'Warm Chocolate Walnut Brownie',
      price: 190,
      section: 'Desserts',
      section_order: 5,
      sort_order: 2,
      photo_url:
        'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=400&auto=format&fit=crop&q=70',
      description: 'Fudgy dark chocolate brownie with toasted walnuts.',
      is_veg: true,
      available: true,
      todays_special: false,
    },
  ];

  return rows.map((row, idx) => ({
    ...row,
    id: `30000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`,
    restaurant_id: BOCCA_RESTAURANT_ID,
    created_at: now,
    updated_at: now,
  }));
}

const TINY_PLACEHOLDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="#F3E9DC"/><circle cx="80" cy="80" r="46" fill="#5C3A21"/><circle cx="80" cy="80" r="34" fill="#FAF5EE"/></svg>`;

export class SupabaseMockController {
  public restaurants: RestaurantRow[];
  public tables: TableRow[];
  public menuItems: MenuItemRow[];
  public users = new Map<string, MockUser>();
  public customers: CustomerRow[] = [];
  public coupons: CouponRow[] = [];
  public orders: OrderRow[] = [];
  public orderItems: OrderItemRow[] = [];
  public bills: BillRow[] = [];
  public serviceRequests: ServiceRequestRow[] = [];
  public complaints: ComplaintRow[] = [];

  public rpcCalls: Array<{ name: string; body: Record<string, unknown> }> = [];
  public latencyMs: number;
  public blockExternalImages: boolean;

  private seq = 1;
  private bindingSeq = 100;
  private channels: JoinedChannel[] = [];
  private pendingEmailChanges = new Map<string, string>();

  constructor(options: SupabaseMockOptions = {}) {
    this.restaurants = [createInitialRestaurant()];
    this.tables = createInitialTables();
    this.menuItems = createInitialMenuItems();
    this.latencyMs = options.latencyMs ?? 0;
    this.blockExternalImages = options.blockExternalImages ?? false;
  }

  private nextUuid(prefix: string): string {
    const n = String(this.seq++).padStart(12, '0');
    return `${prefix}-0000-4000-8000-${n}`;
  }

  public async install(page: Page): Promise<void> {
    await page.route('https://images.unsplash.com/**', async (route) => {
      if (this.latencyMs > 0) {
        await new Promise((r) => setTimeout(r, this.latencyMs));
      }
      if (this.blockExternalImages) {
        await route.abort('timedout');
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'image/svg+xml',
        body: TINY_PLACEHOLDER_SVG,
      });
    });

    await page.route('https://mock-project.supabase.co/**', async (route) => {
      if (this.latencyMs > 0) {
        await new Promise((r) => setTimeout(r, this.latencyMs));
      }
      await this.handleHttp(route);
    });

    await page.routeWebSocket(
      /mock-project\.supabase\.co\/realtime\/v1\/websocket/,
      (ws) => {
        this.handleWebSocket(ws);
      }
    );
  }

  public pushOrderStatus(orderId: string, status: OrderStatus): OrderRow {
    const order = this.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new Error(`Mock order not found: ${orderId}`);
    }
    const oldRecord = { ...order };
    order.status = status;
    order.updated_at = new Date().toISOString();
    this.broadcastPostgresUpdate('orders', order.id, order, oldRecord);
    return { ...order };
  }

  public pushServiceRequestStatus(
    requestId: string,
    status: ServiceRequestStatus
  ): ServiceRequestRow {
    const req = this.serviceRequests.find((r) => r.id === requestId);
    if (!req) {
      throw new Error(`Mock service_request not found: ${requestId}`);
    }
    const oldRecord = { ...req };
    req.status = status;
    req.updated_at = new Date().toISOString();
    if (status === 'accepted') {
      req.accepted_at = new Date().toISOString();
      req.accepted_by = 'staff-waiter-1';
    }
    this.broadcastPostgresUpdate('service_requests', req.id, req, oldRecord);
    return { ...req };
  }

  private broadcastPostgresUpdate(
    table: string,
    rowId: string,
    newRecord: unknown,
    oldRecord: unknown
  ): void {
    const timestamp = new Date().toISOString();
    for (const channel of this.channels) {
      const matchingIds = channel.bindings
        .filter((b) => {
          if (b.table !== table) return false;
          if (b.event !== '*' && b.event.toUpperCase() !== 'UPDATE') return false;
          if (b.filter && b.filter.startsWith('id=eq.')) {
            return b.filter.slice('id=eq.'.length) === rowId;
          }
          return true;
        })
        .map((b) => b.id);

      if (matchingIds.length === 0) continue;

      const payload = {
        ids: matchingIds,
        data: {
          schema: 'public',
          table,
          commit_timestamp: timestamp,
          type: 'UPDATE',
          errors: null,
          columns: [],
          record: newRecord,
          old_record: oldRecord,
        },
      };

      const frame = channel.isArrayProtocol
        ? JSON.stringify([channel.joinRef, null, channel.topic, 'postgres_changes', payload])
        : JSON.stringify({
            join_ref: channel.joinRef,
            ref: null,
            topic: channel.topic,
            event: 'postgres_changes',
            payload,
          });

      try {
        channel.ws.send(frame);
      } catch {
        // Ignore closed socket
      }
    }
  }

  private handleWebSocket(ws: WebSocketRoute): void {
    ws.onMessage((rawMessage) => {
      const text =
        typeof rawMessage === 'string'
          ? rawMessage
          : Buffer.from(rawMessage).toString('utf8');

      let isArrayProtocol = false;
      let joinRef: string | null = null;
      let ref: string | null = null;
      let topic = '';
      let event = '';
      let payload: Record<string, unknown> = {};

      try {
        const parsed = JSON.parse(text) as unknown;
        if (Array.isArray(parsed)) {
          isArrayProtocol = true;
          [joinRef, ref, topic, event, payload] = parsed as [
            string | null,
            string | null,
            string,
            string,
            Record<string, unknown>,
          ];
        } else if (parsed && typeof parsed === 'object') {
          const obj = parsed as Record<string, unknown>;
          joinRef = (obj.join_ref as string | null) ?? null;
          ref = (obj.ref as string | null) ?? null;
          topic = String(obj.topic ?? '');
          event = String(obj.event ?? '');
          payload = (obj.payload as Record<string, unknown>) ?? {};
        }
      } catch {
        return;
      }

      const sendReply = (responsePayload: Record<string, unknown>) => {
        const replyPayload = { status: 'ok', response: responsePayload };
        const frame = isArrayProtocol
          ? JSON.stringify([joinRef, ref, topic, 'phx_reply', replyPayload])
          : JSON.stringify({
              join_ref: joinRef,
              ref,
              topic,
              event: 'phx_reply',
              payload: replyPayload,
            });
        ws.send(frame);
      };

      if (event === 'heartbeat') {
        sendReply({});
        return;
      }

      if (event === 'phx_join') {
        const config = (payload.config as Record<string, unknown> | undefined) ?? {};
        const pgChanges = Array.isArray(config.postgres_changes)
          ? (config.postgres_changes as Array<Record<string, unknown>>)
          : [];

        const bindings: RealtimeBinding[] = pgChanges.map((entry) => ({
          id: this.bindingSeq++,
          event: String(entry.event ?? '*'),
          schema: String(entry.schema ?? 'public'),
          table: String(entry.table ?? ''),
          filter: typeof entry.filter === 'string' ? entry.filter : undefined,
        }));

        this.channels = this.channels.filter(
          (ch) => !(ch.ws === ws && ch.topic === topic)
        );
        this.channels.push({
          ws,
          joinRef,
          topic,
          isArrayProtocol,
          bindings,
        });

        sendReply({ postgres_changes: bindings });
        return;
      }

      if (event === 'phx_leave') {
        this.channels = this.channels.filter(
          (ch) => !(ch.ws === ws && ch.topic === topic)
        );
        sendReply({});
        return;
      }

      if (event === 'access_token') {
        sendReply({});
      }
    });

    ws.onClose(() => {
      this.channels = this.channels.filter((ch) => ch.ws !== ws);
    });
  }

  private findUserByEmail(email: string): MockUser | undefined {
    const clean = email.trim().toLowerCase();
    for (const user of this.users.values()) {
      if (user.email.toLowerCase() === clean) return user;
    }
    return undefined;
  }

  private getRequestUser(route: Route): MockUser | null {
    const headers = route.request().headers();
    const authHeader = headers['authorization'] || headers['Authorization'];
    const sub = decodeJwtSub(authHeader);
    if (!sub) return null;
    return this.users.get(sub) ?? null;
  }

  private async json(route: Route, status: number, body: unknown): Promise<void> {
    await route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  }

  private async handleHttp(route: Route): Promise<void> {
    const req = route.request();
    const url = new URL(req.url());
    const pathname = url.pathname;
    const method = req.method().toUpperCase();

    if (pathname.startsWith('/auth/v1/')) {
      await this.handleAuth(route, pathname, method);
      return;
    }

    if (pathname.startsWith('/rest/v1/rpc/')) {
      const fnName = pathname.slice('/rest/v1/rpc/'.length);
      await this.handleRpc(route, fnName);
      return;
    }

    if (pathname.startsWith('/rest/v1/')) {
      const table = pathname.slice('/rest/v1/'.length);
      await this.handleRestTable(route, table, method, url);
      return;
    }

    await this.json(route, 404, { message: `Unhandled mock path: ${pathname}` });
  }

  private parseJsonBody(route: Route): Record<string, unknown> {
    const raw = route.request().postData();
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return {};
    }
  }

  private async handleAuth(
    route: Route,
    pathname: string,
    method: string
  ): Promise<void> {
    if (pathname === '/auth/v1/otp' && method === 'POST') {
      const body = this.parseJsonBody(route);
      const email = String(body.email ?? '').trim().toLowerCase();
      const createUser = body.create_user !== false;
      const existing = this.findUserByEmail(email);

      if (!createUser && !existing) {
        await this.json(route, 422, {
          code: 422,
          error_code: 'otp_disabled',
          msg: 'Signups not allowed for otp',
        });
        return;
      }

      await this.json(route, 200, {});
      return;
    }

    if (pathname === '/auth/v1/verify' && method === 'POST') {
      const body = this.parseJsonBody(route);
      const email = String(body.email ?? '').trim().toLowerCase();
      const token = String(body.token ?? '').trim();
      const type = String(body.type ?? 'email');

      if (token !== MOCK_OTP_CODE) {
        await this.json(route, 403, {
          code: 403,
          error_code: 'otp_expired',
          msg: 'Token has expired or is invalid',
        });
        return;
      }

      let user: MockUser | undefined;
      if (type === 'email_change') {
        const pendingUserId = this.pendingEmailChanges.get(email);
        const currentUser =
          (pendingUserId ? this.users.get(pendingUserId) : undefined) ??
          this.getRequestUser(route) ??
          undefined;
        if (!currentUser) {
          await this.json(route, 401, { msg: 'Invalid session for email_change' });
          return;
        }
        this.pendingEmailChanges.delete(email);
        currentUser.email = email;
        currentUser.updated_at = new Date().toISOString();
        user = currentUser;
      } else {
        user = this.findUserByEmail(email);
        if (!user) {
          const now = new Date().toISOString();
          user = {
            id: this.nextUuid('a0000000'),
            aud: 'authenticated',
            role: 'authenticated',
            email,
            email_confirmed_at: now,
            created_at: now,
            updated_at: now,
            app_metadata: { provider: 'email', providers: ['email'] },
            user_metadata: {},
          };
          this.users.set(user.id, user);
        }
      }

      const accessToken = createMockJwt(user);
      await this.json(route, 200, {
        access_token: accessToken,
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: `mock-refresh-${user.id}`,
        user,
      });
      return;
    }

    if (pathname === '/auth/v1/user' && method === 'GET') {
      const user = this.getRequestUser(route);
      if (!user) {
        await this.json(route, 401, { msg: 'Invalid JWT' });
        return;
      }
      await this.json(route, 200, user);
      return;
    }

    if (pathname === '/auth/v1/user' && method === 'PUT') {
      const user = this.getRequestUser(route);
      if (!user) {
        await this.json(route, 401, { msg: 'Invalid JWT' });
        return;
      }
      const body = this.parseJsonBody(route);
      const nextEmail =
        typeof body.email === 'string' ? body.email.trim().toLowerCase() : undefined;
      if (nextEmail) {
        this.pendingEmailChanges.set(nextEmail, user.id);
      }
      // Do not mutate user.email until verifyOtp('email_change') completes, matching Supabase Auth
      await this.json(route, 200, {
        ...user,
        new_email: nextEmail,
      });
      return;
    }

    if (pathname === '/auth/v1/token' && method === 'POST') {
      const body = this.parseJsonBody(route);
      const refresh = String(body.refresh_token ?? '');
      const userId = refresh.startsWith('mock-refresh-')
        ? refresh.slice('mock-refresh-'.length)
        : '';
      const user = this.users.get(userId);
      if (!user) {
        await this.json(route, 400, { error: 'invalid_grant', error_description: 'Invalid Refresh Token' });
        return;
      }
      await this.json(route, 200, {
        access_token: createMockJwt(user),
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: `mock-refresh-${user.id}`,
        user,
      });
      return;
    }

    if (pathname === '/auth/v1/logout' && method === 'POST') {
      await route.fulfill({ status: 204, body: '' });
      return;
    }

    await this.json(route, 404, { msg: `Unhandled auth endpoint: ${method} ${pathname}` });
  }

  private async handleRpc(route: Route, fnName: string): Promise<void> {
    const body = this.parseJsonBody(route);
    this.rpcCalls.push({ name: fnName, body });

    const authUser = this.getRequestUser(route);

    if (fnName === 'create_service_request') {
      const restaurantId = String(body.p_restaurant_id ?? '');
      const tableId = String(body.p_table_id ?? '');
      const reason = String(body.p_reason ?? '') as ServiceRequestReason;
      const note = body.p_note ? String(body.p_note) : null;

      const table = this.tables.find(
        (t) => t.id === tableId && t.restaurant_id === restaurantId && t.active
      );
      if (!table) {
        await this.json(route, 400, {
          code: 'P0001',
          message: 'INVALID_TABLE: We could not find that table.',
        });
        return;
      }

      const now = new Date().toISOString();
      const row: ServiceRequestRow = {
        id: this.nextUuid('70000000'),
        restaurant_id: restaurantId,
        table_id: table.id,
        table_number: table.table_number,
        reason,
        note,
        status: 'open',
        accepted_by: null,
        accepted_at: null,
        created_at: now,
        updated_at: now,
      };
      this.serviceRequests.push(row);
      await this.json(route, 200, row);
      return;
    }

    if (!authUser) {
      await this.json(route, 401, {
        code: 'P0001',
        message: 'AUTH_REQUIRED: Please sign in first.',
      });
      return;
    }

    if (fnName === 'complete_customer_registration') {
      const cleanName = String(body.p_name ?? '').trim();
      const cleanEmail = String(body.p_email ?? '').trim().toLowerCase();
      if (cleanEmail !== authUser.email.toLowerCase()) {
        await this.json(route, 400, {
          code: 'P0001',
          message: 'EMAIL_MISMATCH: Verified email mismatch.',
        });
        return;
      }

      let normalizedPhone: string | null = null;
      let normalizedWhatsapp: string | null = null;
      try {
        normalizedPhone = normalizePhoneSql(String(body.p_phone ?? ''));
        if (!normalizedPhone) throw new Error('INVALID_PHONE');
        normalizedWhatsapp = body.p_whatsapp_number
          ? normalizePhoneSql(String(body.p_whatsapp_number))
          : null;
      } catch (err) {
        await this.json(route, 400, {
          code: 'P0001',
          message: err instanceof Error ? err.message : 'INVALID_PHONE',
        });
        return;
      }

      let customer = this.customers.find((c) => c.user_id === authUser.id);
      if (normalizedWhatsapp) {
        const couponOwnerConflict = this.coupons.find(
          (cp) =>
            cp.whatsapp_number === normalizedWhatsapp &&
            cp.customer_id !== customer?.id
        );
        const customerConflict = this.customers.find(
          (c) =>
            c.whatsapp_number === normalizedWhatsapp &&
            c.user_id !== authUser.id
        );
        if (couponOwnerConflict || customerConflict) {
          await this.json(route, 400, {
            code: 'P0001',
            message:
              'WHATSAPP_ALREADY_USED: This WhatsApp number already claimed a 15% welcome coupon on another account.',
          });
          return;
        }
      }

      const now = new Date().toISOString();
      if (!customer) {
        customer = {
          id: this.nextUuid('c0000000'),
          user_id: authUser.id,
          name: cleanName,
          phone: normalizedPhone,
          email: cleanEmail,
          whatsapp_number: normalizedWhatsapp,
          coupon_claimed: false,
          created_at: now,
          updated_at: now,
        };
        this.customers.push(customer);
      } else {
        customer.name = cleanName;
        customer.phone = normalizedPhone;
        customer.email = cleanEmail;
        customer.whatsapp_number = normalizedWhatsapp;
        customer.updated_at = now;
      }

      const hasPriorOrder = this.orders.some((o) => o.customer_id === customer!.id);
      let coupon =
        this.coupons.find((cp) => cp.customer_id === customer!.id) ?? null;

      if (
        normalizedWhatsapp &&
        !customer.coupon_claimed &&
        !hasPriorOrder &&
        !coupon
      ) {
        coupon = {
          id: this.nextUuid('d0000000'),
          customer_id: customer.id,
          whatsapp_number: normalizedWhatsapp,
          code: `BOCCA15-${customer.id.replace(/-/g, '').slice(0, 6).toUpperCase()}`,
          percent: 15,
          used: false,
          used_order_id: null,
          created_at: now,
          used_at: null,
        };
        this.coupons.push(coupon);
        customer.coupon_claimed = true;
      }

      await this.json(route, 200, { customer, coupon });
      return;
    }

    const customer = this.customers.find((c) => c.user_id === authUser.id);
    if (!customer) {
      await this.json(route, 400, {
        code: 'P0001',
        message: 'CUSTOMER_NOT_FOUND: Complete registration first.',
      });
      return;
    }

    if (fnName === 'update_customer_profile') {
      const clearWhatsapp = Boolean(body.p_clear_whatsapp);
      if (body.p_email) {
        const cleanEmail = String(body.p_email).trim().toLowerCase();
        if (cleanEmail !== authUser.email.toLowerCase()) {
          await this.json(route, 400, {
            code: 'P0001',
            message: 'EMAIL_NOT_VERIFIED: Email must match verified auth session.',
          });
          return;
        }
        customer.email = cleanEmail;
      }

      if (body.p_name) {
        customer.name = String(body.p_name).trim();
      }

      if (clearWhatsapp) {
        customer.whatsapp_number = null;
      } else if (body.p_whatsapp_number) {
        let nextWa: string | null = null;
        try {
          nextWa = normalizePhoneSql(String(body.p_whatsapp_number));
        } catch (err) {
          await this.json(route, 400, {
            code: 'P0001',
            message: err instanceof Error ? err.message : 'INVALID_PHONE',
          });
          return;
        }
        if (nextWa) {
          const conflict = this.customers.find(
            (c) => c.whatsapp_number === nextWa && c.id !== customer.id
          );
          const couponConflict = this.coupons.find(
            (cp) => cp.whatsapp_number === nextWa && cp.customer_id !== customer.id
          );
          if (conflict || couponConflict) {
            await this.json(route, 400, {
              code: 'P0001',
              message:
                'WHATSAPP_ALREADY_USED: This WhatsApp number is already linked to another account.',
            });
            return;
          }
          customer.whatsapp_number = nextWa;
        }
      }

      customer.updated_at = new Date().toISOString();
      // Never create a second coupon or reset coupon_claimed here
      await this.json(route, 200, customer);
      return;
    }

    if (fnName === 'place_customer_order') {
      const restaurantId = String(body.p_restaurant_id ?? '');
      const tableId = String(body.p_table_id ?? '');
      const itemsInput = Array.isArray(body.p_items)
        ? (body.p_items as Array<{ item_id: string; quantity: number }>)
        : [];
      const paymentMethod = String(body.p_payment_method ?? 'cash') as PaymentMethod;
      const kitchenNote = body.p_kitchen_note ? String(body.p_kitchen_note) : null;
      const applyCoupon = body.p_apply_coupon !== false;

      const table = this.tables.find(
        (t) => t.id === tableId && t.restaurant_id === restaurantId && t.active
      );
      if (!table) {
        await this.json(route, 400, {
          code: 'P0001',
          message: 'INVALID_TABLE: Table not found.',
        });
        return;
      }

      let subtotal = 0;
      const resolvedLines: Array<{ item: MenuItemRow; quantity: number }> = [];
      for (const entry of itemsInput) {
        const menuItem = this.menuItems.find(
          (m) => m.id === entry.item_id && m.restaurant_id === restaurantId
        );
        if (!menuItem || !menuItem.available) {
          await this.json(route, 400, {
            code: 'P0001',
            message: 'ITEM_SOLD_OUT: One or more items just sold out.',
          });
          return;
        }
        const qty = Math.max(1, Math.floor(Number(entry.quantity)));
        subtotal += Number(menuItem.price) * qty;
        resolvedLines.push({ item: menuItem, quantity: qty });
      }

      const activeCoupon = applyCoupon
        ? this.coupons.find((cp) => cp.customer_id === customer.id && !cp.used)
        : undefined;

      const discountAmount = activeCoupon
        ? Math.round(subtotal * Number(activeCoupon.percent)) / 100
        : 0;
      const total = Number((subtotal - discountAmount).toFixed(2));
      const now = new Date().toISOString();
      const orderNumSeq = 1000 + this.orders.length + 1;
      const orderId = this.nextUuid('e0000000');

      const order: OrderRow = {
        id: orderId,
        order_number: `BC-${orderNumSeq}`,
        restaurant_id: restaurantId,
        table_id: table.id,
        table_number: table.table_number,
        customer_id: customer.id,
        status: 'received',
        subtotal,
        discount_amount: discountAmount,
        total,
        coupon_used: Boolean(activeCoupon),
        coupon_id: activeCoupon?.id ?? null,
        kitchen_note: kitchenNote,
        payment_method: paymentMethod,
        payment_status: 'payment_pending',
        payment_failure_reason: null,
        payment_reference: null,
        paid_at: null,
        paid_marked_by: null,
        created_at: now,
        updated_at: now,
      };
      this.orders.push(order);

      if (activeCoupon) {
        activeCoupon.used = true;
        activeCoupon.used_order_id = order.id;
        activeCoupon.used_at = now;
      }

      for (const line of resolvedLines) {
        this.orderItems.push({
          id: this.nextUuid('f0000000'),
          order_id: order.id,
          item_id: line.item.id,
          item_name: line.item.name,
          quantity: line.quantity,
          price: line.item.price,
          created_at: now,
        });
      }

      this.bills.push({
        id: this.nextUuid('b0000000'),
        bill_number: `BILL-${orderNumSeq}`,
        order_id: order.id,
        restaurant_id: restaurantId,
        customer_id: customer.id,
        subtotal,
        discount_amount: discountAmount,
        total,
        payment_method: paymentMethod,
        payment_status: 'payment_pending',
        issued_at: now,
      });

      await this.json(route, 200, order);
      return;
    }

    if (fnName === 'record_order_payment_failure') {
      const orderId = String(body.p_order_id ?? '');
      const method = String(body.p_payment_method ?? 'upi') as PaymentMethod;
      const reason = String(body.p_failure_reason ?? 'Payment declined');

      const order = this.orders.find(
        (o) => o.id === orderId && o.customer_id === customer.id
      );
      if (!order) {
        await this.json(route, 404, { code: 'P0001', message: 'ORDER_NOT_FOUND' });
        return;
      }
      order.payment_method = method;
      order.payment_status = 'failed';
      order.payment_failure_reason = reason;
      order.updated_at = new Date().toISOString();

      const bill = this.bills.find((b) => b.order_id === order.id);
      if (bill) {
        bill.payment_method = method;
        bill.payment_status = 'failed';
      }

      await this.json(route, 200, order);
      return;
    }

    if (fnName === 'switch_order_to_cash') {
      const orderId = String(body.p_order_id ?? '');
      const order = this.orders.find(
        (o) => o.id === orderId && o.customer_id === customer.id
      );
      if (!order) {
        await this.json(route, 404, { code: 'P0001', message: 'ORDER_NOT_FOUND' });
        return;
      }
      order.payment_method = 'cash';
      order.payment_status = 'payment_pending';
      order.payment_failure_reason = null;
      order.updated_at = new Date().toISOString();

      const bill = this.bills.find((b) => b.order_id === order.id);
      if (bill) {
        bill.payment_method = 'cash';
        bill.payment_status = 'payment_pending';
      }

      await this.json(route, 200, order);
      return;
    }

    await this.json(route, 404, { message: `Unhandled RPC: ${fnName}` });
  }

  private async handleRestTable(
    route: Route,
    table: string,
    method: string,
    url: URL
  ): Promise<void> {
    const headers = route.request().headers();
    const accept = headers['accept'] || headers['Accept'] || '';
    const wantsSingleObject = accept.includes('application/vnd.pgrst.object+json');
    const authUser = this.getRequestUser(route);
    const activeCustomer = authUser
      ? this.customers.find((c) => c.user_id === authUser.id) ?? null
      : null;

    if (method === 'POST' && table === 'complaints') {
      if (!activeCustomer) {
        await this.json(route, 401, { code: '42501', message: 'AUTH_REQUIRED' });
        return;
      }
      const body = this.parseJsonBody(route);
      const now = new Date().toISOString();
      const complaint: ComplaintRow = {
        id: this.nextUuid('90000000'),
        restaurant_id: String(body.restaurant_id ?? BOCCA_RESTAURANT_ID),
        order_id: String(body.order_id ?? ''),
        customer_id: activeCustomer.id,
        table_number: body.table_number ? String(body.table_number) : null,
        message: String(body.message ?? ''),
        status: 'open',
        resolution_note: null,
        resolved_by: null,
        resolved_at: null,
        created_at: now,
        updated_at: now,
      };
      this.complaints.push(complaint);
      await this.json(route, 201, wantsSingleObject ? complaint : [complaint]);
      return;
    }

    if (method !== 'GET') {
      await this.json(route, 405, { message: `Method ${method} not mocked for ${table}` });
      return;
    }

    let rows: Array<Record<string, unknown>> = [];
    switch (table) {
      case 'restaurants':
        rows = [...this.restaurants] as unknown as Array<Record<string, unknown>>;
        break;
      case 'tables':
        rows = [...this.tables] as unknown as Array<Record<string, unknown>>;
        break;
      case 'menu_items':
        rows = [...this.menuItems] as unknown as Array<Record<string, unknown>>;
        break;
      case 'customers':
        rows = (
          authUser
            ? this.customers.filter((c) => c.user_id === authUser.id)
            : []
        ) as unknown as Array<Record<string, unknown>>;
        break;
      case 'coupons':
        rows = (
          activeCustomer
            ? this.coupons.filter((cp) => cp.customer_id === activeCustomer.id)
            : []
        ) as unknown as Array<Record<string, unknown>>;
        break;
      case 'orders':
        rows = (
          activeCustomer
            ? this.orders.filter((o) => o.customer_id === activeCustomer.id)
            : []
        ) as unknown as Array<Record<string, unknown>>;
        break;
      case 'order_items': {
        const ownOrderIds = new Set(
          activeCustomer
            ? this.orders
                .filter((o) => o.customer_id === activeCustomer.id)
                .map((o) => o.id)
            : []
        );
        rows = this.orderItems.filter((oi) =>
          ownOrderIds.has(oi.order_id)
        ) as unknown as Array<Record<string, unknown>>;
        break;
      }
      case 'bills':
        rows = (
          activeCustomer
            ? this.bills.filter((b) => b.customer_id === activeCustomer.id)
            : []
        ) as unknown as Array<Record<string, unknown>>;
        break;
      case 'complaints':
        rows = (
          activeCustomer
            ? this.complaints.filter((c) => c.customer_id === activeCustomer.id)
            : []
        ) as unknown as Array<Record<string, unknown>>;
        break;
      case 'service_requests':
        rows = [...this.serviceRequests] as unknown as Array<Record<string, unknown>>;
        break;
      default:
        await this.json(route, 404, { message: `Unknown table: ${table}` });
        return;
    }

    // Apply PostgREST query filters
    for (const [key, value] of url.searchParams.entries()) {
      if (key === 'select' || key === 'order' || key === 'limit') continue;
      if (value.startsWith('eq.')) {
        const target = value.slice(3);
        rows = rows.filter((row) => {
          const val = row[key];
          if (typeof val === 'boolean') return String(val) === target;
          return String(val ?? '') === target;
        });
      } else if (value.startsWith('in.(') && value.endsWith(')')) {
        const inner = value.slice(4, -1);
        const allowed = new Set(
          inner ? inner.split(',').map((s) => s.replace(/^"|"$/g, '')) : []
        );
        rows = rows.filter((row) => allowed.has(String(row[key] ?? '')));
      }
    }

    // Apply PostgREST order params
    const orderClauses = url.searchParams
      .getAll('order')
      .flatMap((clause) => clause.split(','))
      .map((part) => part.trim())
      .filter(Boolean);

    if (orderClauses.length > 0) {
      rows.sort((a, b) => {
        for (const clause of orderClauses) {
          const [col, dir = 'asc'] = clause.split('.');
          const av = a[col];
          const bv = b[col];
          let cmp = 0;
          if (typeof av === 'number' && typeof bv === 'number') {
            cmp = av - bv;
          } else {
            cmp = String(av ?? '').localeCompare(String(bv ?? ''), undefined, {
              numeric: true,
            });
          }
          if (cmp !== 0) {
            return dir === 'desc' ? -cmp : cmp;
          }
        }
        return 0;
      });
    }

    const limitStr = url.searchParams.get('limit');
    if (limitStr) {
      const limit = Number(limitStr);
      if (!Number.isNaN(limit) && limit >= 0) {
        rows = rows.slice(0, limit);
      }
    }

    if (wantsSingleObject) {
      if (rows.length !== 1) {
        await this.json(route, 406, {
          code: 'PGRST116',
          details: `The result contains ${rows.length} rows`,
          hint: null,
          message: 'JSON object requested, multiple (or no) rows returned',
        });
        return;
      }
      await this.json(route, 200, rows[0]);
      return;
    }

    await this.json(route, 200, rows);
  }
}
