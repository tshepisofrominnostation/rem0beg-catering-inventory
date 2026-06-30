const jwt    = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const SUPA_URL   = process.env.SUPABASE_URL   || 'https://cbllyweteqbfrkjdkeor.supabase.co';
const SUPA_KEY   = process.env.SUPABASE_SERVICE_KEY;
const JWT_SECRET = process.env.JWT_SECRET || 'rem0beg-catering-2026';
const DB_PASS    = process.env.SUPABASE_DB_PASSWORD; // optional — enables /init auto-schema

// ── Supabase REST helper ──────────────────────────────────────────
async function sb(path, options = {}) {
  const base = SUPA_URL.replace(/\/rest\/v1\/?$/, '');
  const url  = `${base}/rest/v1${path}`;
  const res  = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'apikey': SUPA_KEY,
      'Authorization': `Bearer ${SUPA_KEY}`,
      'Prefer': options.prefer || 'return=representation',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) throw { status: res.status, message: data?.message || data?.error || text };
  return data;
}

// ── JWT ───────────────────────────────────────────────────────────
const signToken = u => jwt.sign(
  { id: u.id, username: u.username, role: u.role, full_name: u.full_name },
  JWT_SECRET, { expiresIn: '8h' }
);
function verifyToken(authHeader) {
  if (!authHeader?.startsWith('Bearer ')) throw { status: 401, message: 'No token' };
  try { return jwt.verify(authHeader.split(' ')[1], JWT_SECRET); }
  catch { throw { status: 401, message: 'Invalid or expired token' }; }
}

// ── Response/CORS ─────────────────────────────────────────────────
const cors = () => ({
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Content-Type': 'application/json',
});
const ok  = (body, s=200) => ({ statusCode: s, headers: cors(), body: JSON.stringify(body) });
const err = (msg,  s=500) => ({ statusCode: s, headers: cors(), body: JSON.stringify({ error: msg }) });

// ══════════════════════════════════════════════════════════════════
exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: cors(), body: '' };

  const rawPath = event.path || '';
  const path = rawPath
    .replace(/^\/\.netlify\/functions\/api/, '')
    .replace(/^\/api/, '')
    || '/';
  const method = event.httpMethod;
  const body   = event.body ? JSON.parse(event.body) : {};
  const auth   = event.headers?.authorization || event.headers?.Authorization || '';

  try {
    // HEALTH
    if (path === '/' || path === '/health') {
      try {
        await sb('/catering_users?select=id&limit=1', { prefer: 'return=minimal' });
        return ok({ status: 'ok', db: 'connected', ts: new Date() });
      } catch {
        return ok({ status: 'degraded', db: 'schema not initialised — run POST /api/init', ts: new Date() });
      }
    }

    // INIT — creates schema via pg direct connection (requires SUPABASE_DB_PASSWORD)
    if (path === '/init' && method === 'POST') {
      if (!DB_PASS) {
        return err('Set SUPABASE_DB_PASSWORD env var on Netlify to enable auto-init. Alternatively paste supabase_schema.sql into your Supabase SQL Editor.', 503);
      }
      const { Client } = require('pg');
      const client = new Client({
        host: `db.cbllyweteqbfrkjdkeor.supabase.co`,
        port: 5432,
        database: 'postgres',
        user: 'postgres',
        password: DB_PASS,
        ssl: { rejectUnauthorized: false },
        connectionTimeoutMillis: 10000,
      });
      await client.connect();
      const schema = `
        CREATE TABLE IF NOT EXISTS catering_users (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(), username TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL, full_name TEXT NOT NULL,
          role TEXT NOT NULL CHECK (role IN ('admin','manager','staff')),
          email TEXT UNIQUE, is_active BOOLEAN DEFAULT TRUE, created_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS catering_items (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(), item_code TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL, description TEXT, category_name TEXT, emoji TEXT,
          qty_available INTEGER DEFAULT 0 CHECK (qty_available >= 0),
          qty_out INTEGER DEFAULT 0, qty_damaged INTEGER DEFAULT 0, qty_missing INTEGER DEFAULT 0,
          bin_code TEXT, status TEXT DEFAULT 'IN STORE', purchase_price NUMERIC(12,2),
          last_scanned_at TIMESTAMPTZ, last_scanned_by TEXT,
          created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS catering_clients (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(), client_name TEXT NOT NULL,
          contact_person TEXT, phone TEXT, email TEXT, address TEXT, notes TEXT,
          is_active BOOLEAN DEFAULT TRUE, created_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS catering_movements (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(), item_code TEXT NOT NULL,
          item_name TEXT, action TEXT NOT NULL, qty INTEGER NOT NULL CHECK (qty > 0),
          qty_damaged INTEGER DEFAULT 0, qty_missing INTEGER DEFAULT 0,
          client_name TEXT, event_name TEXT, event_date DATE, return_date DATE,
          driver_name TEXT, vehicle_reg TEXT, notes TEXT,
          performed_by_name TEXT, performed_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS catering_notifications (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          type TEXT NOT NULL, title TEXT NOT NULL, message TEXT,
          is_read BOOLEAN DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT NOW()
        );
        ALTER TABLE catering_users         ENABLE ROW LEVEL SECURITY;
        ALTER TABLE catering_items         ENABLE ROW LEVEL SECURITY;
        ALTER TABLE catering_clients       ENABLE ROW LEVEL SECURITY;
        ALTER TABLE catering_movements     ENABLE ROW LEVEL SECURITY;
        ALTER TABLE catering_notifications ENABLE ROW LEVEL SECURITY;
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='catering_users'         AND policyname='srole_users')   THEN CREATE POLICY srole_users         ON catering_users         FOR ALL USING (true); END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='catering_items'         AND policyname='srole_items')   THEN CREATE POLICY srole_items         ON catering_items         FOR ALL USING (true); END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='catering_clients'       AND policyname='srole_clients') THEN CREATE POLICY srole_clients       ON catering_clients       FOR ALL USING (true); END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='catering_movements'     AND policyname='srole_mov')     THEN CREATE POLICY srole_mov           ON catering_movements     FOR ALL USING (true); END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='catering_notifications' AND policyname='srole_notif')   THEN CREATE POLICY srole_notif         ON catering_notifications FOR ALL USING (true); END IF;
        END $$;
      `;
      await client.query(schema);
      await client.end();

      // Seed data via REST
      return ok(await seedData());
    }

    // AUTH LOGIN
    if (path === '/auth/login' && method === 'POST') {
      const { username, password } = body;
      if (!username || !password) return err('Username and password required', 400);
      const users = await sb(`/catering_users?username=eq.${username.toLowerCase()}&is_active=eq.true`);
      if (!users.length) return err('Invalid credentials', 401);
      const user  = users[0];
      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) return err('Invalid credentials', 401);
      return ok({ token: signToken(user), user: { id: user.id, username: user.username, role: user.role, full_name: user.full_name } });
    }

    // AUTH ME
    if (path === '/auth/me' && method === 'GET') {
      const user = verifyToken(auth);
      return ok({ user });
    }

    // ── Require auth ──────────────────────────────────────────────
    const currentUser = verifyToken(auth);

    // DASHBOARD
    if (path === '/dashboard' && method === 'GET') {
      const [items, movements, clients] = await Promise.all([
        sb('/catering_items?select=qty_available,qty_out,qty_missing,qty_damaged,status'),
        sb('/catering_movements?select=action,qty,performed_at,item_code,client_name,event_name,performed_by_name&order=performed_at.desc&limit=10'),
        sb('/catering_clients?select=id&is_active=eq.true'),
      ]);
      const today = new Date().toISOString().split('T')[0];
      return ok({
        kpis: {
          total_items:   items.length,
          total_in_store: items.reduce((s,i)=>s+(i.qty_available||0),0),
          total_out:     items.reduce((s,i)=>s+(i.qty_out||0),0),
          total_missing: items.reduce((s,i)=>s+(i.qty_missing||0),0),
          total_damaged: items.reduce((s,i)=>s+(i.qty_damaged||0),0),
          returned_today: movements.filter(m=>m.action==='CHECK_IN'&&m.performed_at?.startsWith(today)).reduce((s,m)=>s+(m.qty||0),0),
          active_clients: clients.length,
        },
        recent_activity: movements,
      });
    }

    // ITEMS LIST
    if (path === '/items' && method === 'GET') {
      const { q, category, status } = event.queryStringParameters || {};
      let query = '/catering_items?select=*&order=category_name.asc,item_code.asc';
      if (status)   query += `&status=eq.${status}`;
      if (category) query += `&category_name=eq.${encodeURIComponent(category)}`;
      let items = await sb(query);
      if (q) { const ql=q.toLowerCase(); items=items.filter(i=>i.item_code?.toLowerCase().includes(ql)||i.name?.toLowerCase().includes(ql)); }
      return ok(items);
    }

    // ITEM BY CODE
    const itemCode = path.match(/^\/items\/([^/]+)$/);
    if (itemCode && method === 'GET') {
      const items = await sb(`/catering_items?item_code=eq.${itemCode[1].toUpperCase()}`);
      if (!items.length) return err('Item not found', 404);
      return ok(items[0]);
    }

    // ITEM MOVEMENTS
    const movPath = path.match(/^\/items\/([^/]+)\/movements$/);
    if (movPath && method === 'GET') {
      return ok(await sb(`/catering_movements?item_code=eq.${movPath[1].toUpperCase()}&order=performed_at.desc&limit=50`));
    }

    // ITEMS CREATE
    if (path === '/items' && method === 'POST') {
      if (!['admin','manager'].includes(currentUser.role)) return err('Insufficient permissions', 403);
      const { item_code, name, category_name, qty_available, bin_code, purchase_price, description } = body;
      if (!item_code || !name) return err('item_code and name required', 400);
      const emojiMap = { Tents:'⛺', Furniture:'🪑', Crockery:'🍽️', Cutlery:'🍴', Glassware:'🥂', Equipment:'🔧', Decor:'🌸' };
      const item = await sb('/catering_items', {
        method: 'POST',
        body: JSON.stringify({
          item_code: item_code.toUpperCase(), name, description, category_name: category_name||'Equipment',
          emoji: emojiMap[category_name]||'📦', qty_available: parseInt(qty_available)||0,
          qty_out:0, qty_damaged:0, qty_missing:0, bin_code: bin_code||'G01',
          status:'IN STORE', purchase_price: purchase_price||null,
        }),
      });
      return ok(Array.isArray(item)?item[0]:item, 201);
    }

    // CHECKOUT
    if (path === '/scan/checkout' && method === 'POST') {
      const { item_code, qty, client_name, event_name, event_date, return_date, driver_name, vehicle_reg, notes } = body;
      if (!item_code||!qty||!client_name||!event_name||!event_date) return err('item_code, qty, client_name, event_name, event_date required', 400);
      const items = await sb(`/catering_items?item_code=eq.${item_code.toUpperCase()}`);
      if (!items.length) return err('Item not found', 404);
      const item = items[0];
      if (item.qty_available < parseInt(qty)) return err(`Insufficient stock. Available: ${item.qty_available}`, 400);
      await sb(`/catering_items?item_code=eq.${item_code.toUpperCase()}`, {
        method:'PATCH', prefer:'return=minimal',
        body: JSON.stringify({ qty_available: item.qty_available-parseInt(qty), qty_out:(item.qty_out||0)+parseInt(qty), last_scanned_at:new Date().toISOString(), last_scanned_by:currentUser.full_name }),
      });
      await sb('/catering_movements', {
        method:'POST', prefer:'return=minimal',
        body: JSON.stringify({ item_code:item_code.toUpperCase(), item_name:item.name, action:'CHECK_OUT', qty:parseInt(qty), qty_damaged:0, qty_missing:0, client_name, event_name, event_date, return_date:return_date||null, driver_name:driver_name||null, vehicle_reg:vehicle_reg||null, notes:notes||null, performed_by_name:currentUser.full_name, performed_at:new Date().toISOString() }),
      });
      return ok({ message: `${qty}x ${item.name} checked out to ${client_name} for ${event_name}` }, 201);
    }

    // CHECKIN
    if (path === '/scan/checkin' && method === 'POST') {
      const { item_code, qty_returned, qty_damaged=0, qty_missing=0, notes } = body;
      if (!item_code||qty_returned===undefined) return err('item_code and qty_returned required', 400);
      const items = await sb(`/catering_items?item_code=eq.${item_code.toUpperCase()}`);
      if (!items.length) return err('Item not found', 404);
      const item = items[0];
      const ret=parseInt(qty_returned)||0, dmg=parseInt(qty_damaged)||0, mis=parseInt(qty_missing)||0;
      await sb(`/catering_items?item_code=eq.${item_code.toUpperCase()}`, {
        method:'PATCH', prefer:'return=minimal',
        body: JSON.stringify({ qty_available:item.qty_available+(ret-dmg), qty_out:Math.max(0,(item.qty_out||0)-ret), qty_damaged:(item.qty_damaged||0)+dmg, qty_missing:(item.qty_missing||0)+mis, status:'IN STORE', last_scanned_at:new Date().toISOString(), last_scanned_by:currentUser.full_name }),
      });
      await sb('/catering_movements', {
        method:'POST', prefer:'return=minimal',
        body: JSON.stringify({ item_code:item_code.toUpperCase(), item_name:item.name, action:'CHECK_IN', qty:ret, qty_damaged:dmg, qty_missing:mis, notes:notes||null, performed_by_name:currentUser.full_name, performed_at:new Date().toISOString() }),
      });
      return ok({ message: `${ret}x ${item.name} checked in${mis>0?`, ${mis} missing`:''}${dmg>0?`, ${dmg} damaged`:''}` });
    }

    // CLIENTS
    if (path === '/clients' && method === 'GET')
      return ok(await sb('/catering_clients?is_active=eq.true&order=client_name.asc'));
    if (path === '/clients' && method === 'POST') {
      if (!['admin','manager'].includes(currentUser.role)) return err('Insufficient permissions', 403);
      const { client_name, contact_person, phone, email, address, notes } = body;
      if (!client_name) return err('client_name required', 400);
      const client = await sb('/catering_clients', { method:'POST', body:JSON.stringify({ client_name, contact_person, phone, email, address, notes, is_active:true }) });
      return ok(Array.isArray(client)?client[0]:client, 201);
    }

    // REPORTS
    const rpt = path.match(/^\/reports\/(inventory|missing|damaged|rentals|notifications)$/);
    if (rpt && method === 'GET') {
      const type = rpt[1];
      const data = type==='inventory'   ? await sb('/catering_items?select=*&order=category_name.asc,item_code.asc')
                 : type==='missing'    ? await sb('/catering_items?qty_missing=gt.0&order=qty_missing.desc')
                 : type==='damaged'    ? await sb('/catering_items?qty_damaged=gt.0&order=qty_damaged.desc')
                 : type==='rentals'    ? await sb('/catering_movements?action=eq.CHECK_OUT&order=performed_at.desc&limit=100')
                 :                       await sb('/catering_notifications?order=created_at.desc&limit=100');
      return ok({ report: type, generated_at: new Date(), data });
    }

    // NOTIFICATIONS MARK READ
    const notifRead = path.match(/^\/reports\/notifications\/([^/]+)\/read$/);
    if (notifRead && method === 'PATCH') {
      await sb(`/catering_notifications?id=eq.${notifRead[1]}`, { method:'PATCH', prefer:'return=minimal', body:JSON.stringify({ is_read:true }) });
      return ok({ success: true });
    }

    return err(`Route ${method} ${path} not found`, 404);

  } catch(e) {
    console.error('Error:', e);
    if (e.status) return err(e.message, e.status);
    return err('Internal server error', 500);
  }
};

// ── Seed data (REST-based, called after schema is created) ────────
async function seedData() {
  const results = [];
  const adminHash = await bcrypt.hash('admin123', 10);
  const mgHash    = await bcrypt.hash('manager123', 10);
  const staffHash = await bcrypt.hash('staff123', 10);

  try {
    await sb('/catering_users', { method:'POST', prefer:'resolution=ignore-duplicates',
      body: JSON.stringify([
        { username:'admin',   password_hash:adminHash, full_name:'Admin User',      role:'admin',   email:'admin@rem0beg.co.za',   is_active:true },
        { username:'manager', password_hash:mgHash,    full_name:'Sipho Mokoena',   role:'manager', email:'manager@rem0beg.co.za', is_active:true },
        { username:'staff',   password_hash:staffHash, full_name:'Tshepiso Thosago',role:'staff',   email:'staff@rem0beg.co.za',   is_active:true },
      ]),
    });
    results.push('✓ 3 users seeded');
  } catch(e) { results.push(`Users: ${e.message}`); }

  try {
    await sb('/catering_items', { method:'POST', prefer:'resolution=ignore-duplicates',
      body: JSON.stringify([
        { item_code:'TENT001', name:'3x6 Tent',       category_name:'Tents',    emoji:'⛺', qty_available:8,    qty_out:2,   qty_damaged:0, qty_missing:0, bin_code:'A01', status:'IN STORE',    purchase_price:2500 },
        { item_code:'TENT002', name:'5x10 Marquee',   category_name:'Tents',    emoji:'🏕️', qty_available:0,    qty_out:4,   qty_damaged:0, qty_missing:0, bin_code:'A02', status:'OUT ON HIRE', purchase_price:8500 },
        { item_code:'CHAIR001',name:'Plastic Chair',  category_name:'Furniture',emoji:'🪑', qty_available:498,  qty_out:200, qty_damaged:2, qty_missing:6, bin_code:'B01', status:'IN STORE',    purchase_price:85 },
        { item_code:'TABLE001',name:'Round Table',    category_name:'Furniture',emoji:'🪑', qty_available:85,   qty_out:10,  qty_damaged:0, qty_missing:0, bin_code:'C01', status:'IN STORE',    purchase_price:450 },
        { item_code:'PLATE001',name:'Dinner Plate',   category_name:'Crockery', emoji:'🍽️',qty_available:1150, qty_out:200, qty_damaged:8, qty_missing:0, bin_code:'E01', status:'IN STORE',    purchase_price:35 },
        { item_code:'FORK001', name:'Stainless Fork', category_name:'Cutlery',  emoji:'🍴', qty_available:1800, qty_out:200, qty_damaged:0, qty_missing:0, bin_code:'D01', status:'IN STORE',    purchase_price:12 },
        { item_code:'KNIFE001',name:'Dinner Knife',   category_name:'Cutlery',  emoji:'🔪', qty_available:1800, qty_out:0,   qty_damaged:0, qty_missing:0, bin_code:'D02', status:'IN STORE',    purchase_price:14 },
        { item_code:'GLASS001',name:'Wine Glass',     category_name:'Glassware',emoji:'🥂', qty_available:797,  qty_out:0,   qty_damaged:5, qty_missing:0, bin_code:'F01', status:'IN STORE',    purchase_price:28 },
        { item_code:'COOL001', name:'Cooler Box 100L',category_name:'Equipment',emoji:'🧊', qty_available:12,   qty_out:0,   qty_damaged:0, qty_missing:0, bin_code:'G01', status:'IN STORE',    purchase_price:650 },
      ]),
    });
    results.push('✓ 9 items seeded');
  } catch(e) { results.push(`Items: ${e.message}`); }

  try {
    await sb('/catering_clients', { method:'POST', prefer:'resolution=ignore-duplicates',
      body: JSON.stringify([
        { client_name:'Thabo Nkosi Events',  contact_person:'Thabo Nkosi',    phone:'+27 71 234 5678', email:'thabo@nkosi.co.za',  is_active:true },
        { client_name:'Sunrise Decorations', contact_person:'Sarah Dlamini',  phone:'+27 82 345 6789', email:'info@sunrise.co.za', is_active:true },
        { client_name:'ABC Corporate',       contact_person:'Events Manager', phone:'+27 11 456 7890', email:'events@abc.co.za',   is_active:true },
        { client_name:'JHB Weddings Co.',    contact_person:'Lerato Mokoena', phone:'+27 79 678 9012', email:'jhbwed@gmail.com',   is_active:true },
        { client_name:'Mzansi Gatherings',   contact_person:'Sipho Ndlovu',   phone:'+27 72 789 0123', email:'info@mzansi.co.za',  is_active:true },
      ]),
    });
    results.push('✓ 5 clients seeded');
  } catch(e) { results.push(`Clients: ${e.message}`); }

  try {
    await sb('/catering_notifications', { method:'POST', prefer:'resolution=ignore-duplicates',
      body: JSON.stringify([
        { type:'OVERDUE', title:'Overdue — ABC Corporate',  message:'TENT002 was due back Jun 28. Now 2 days overdue.', is_read:false },
        { type:'MISSING', title:'Missing Items Alert',      message:'6x Plastic Chairs flagged missing from last event.', is_read:false },
        { type:'DAMAGED', title:'Damaged Items Returned',   message:'8x Dinner Plates returned damaged by JHB Weddings.', is_read:false },
      ]),
    });
    results.push('✓ 3 notifications seeded');
  } catch(e) { results.push(`Notifications: ${e.message}`); }

  return { message: 'Schema & seed complete', results };
}
