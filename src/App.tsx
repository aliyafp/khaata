import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type ReactNode,
  type SetStateAction,
} from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Check,
  CircleHelp,
  CreditCard,
  Headphones,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  AudioLines,
  Package,
  Plus,
  Search,
  Settings as SettingsIcon,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  Volume2,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import {
  adjustStock,
  commitTransaction,
  dateLabel,
  emptyState,
  makeDemo,
  makeId,
  money,
  now,
  recordReturn,
  rupeesToPaise,
  summary,
  type Product,
  type BusinessType,
  type State,
  type TxDraftLine,
} from "./domain";
import { guessCategory, parseLedgerSpeech, type LedgerItem } from "./ledger";
import { loadState, resetState } from "./persist";
import { interpret, speak } from "./voice";
import { supabase } from "./supabase";
import { AuthScreen, BusinessSetupScreen, ResetPasswordScreen, StoreSetupScreen } from "./Auth";
import { BrandMark, BrandWord } from "./Brand";
import {
  createStore,
  getMyStores,
  loadStoreState,
  saveStoreState,
  type CloudStore,
} from "./cloud";

type StoreApi = {
  data: State;
  setData: Dispatch<SetStateAction<State>>;
  notify: (s: string) => void;
  openProduct: () => void;
  openTransaction: (kind: "purchase" | "sale" | "return") => void;
  storageMode: "local" | "cloud";
};
import { createContext, useContext } from "react";
const Store = createContext<StoreApi | null>(null);
function useStore() {
  const value = useContext(Store);
  if (!value) throw new Error("Store provider missing");
  return value;
}
const nav = [
  { to: "/", label: "Overview", Icon: LayoutDashboard },
  { to: "/inventory", label: "Inventory", Icon: Package },
  { to: "/purchases", label: "Purchases", Icon: ShoppingCart },
  { to: "/sales", label: "Sales", Icon: CreditCard },
  { to: "/transactions", label: "Transactions", Icon: Activity },
  { to: "/reports", label: "Reports", Icon: BarChart3 },
];
const pageTitles: Record<string, string> = {
  "/": "Your shop, in good hands",
  "/inventory": "Inventory",
  "/purchases": "Purchases",
  "/sales": "Sales",
  "/transactions": "Transactions",
  "/reports": "Reports & insights",
  "/voice": "Ask Khaata",
  "/settings": "Settings",
};

export default function App() {
  return supabase ? <SupabaseRoot /> : <LocalAuthRoot />;
}

function LocalAuthRoot() {
  const [entered, setEntered] = useState(false);
  const [localState, setLocalState] = useState<State | null>(null);
  const [setupDone, setSetupDone] = useState(false);
  if (entered && localState && setupDone) return <Workspace initialData={localState} />;
  if (entered && localState) return <BusinessSetupScreen initialType={localState.settings.businessType || "kirana"} onContinue={(businessType) => {
    setLocalState({ ...localState, settings: { ...localState.settings, businessType } });
    setSetupDone(true);
  }} />;
  return <AuthScreen localOnly onLocalContinue={() => {
    setLocalState(loadState());
    setEntered(true);
  }} />;
}

function SupabaseRoot() {
  const client = supabase!;
  const [session, setSession] = useState<Awaited<ReturnType<typeof client.auth.getSession>>["data"]["session"]>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [stores, setStores] = useState<CloudStore[]>([]);
  const [storesLoading, setStoresLoading] = useState(false);
  const [storeError, setStoreError] = useState("");
  const [creatingStore, setCreatingStore] = useState(false);

  useEffect(() => {
    let active = true;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthLoading(false);
    });
    void client.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setStoreError(error.message);
      setSession(data.session);
      setAuthLoading(false);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [client]);

  const refreshStores = useCallback(async () => {
    setStoresLoading(true);
    setStoreError("");
    try {
      setStores(await getMyStores());
    } catch (error) {
      setStoreError(error instanceof Error ? error.message : "Could not load your shops.");
    } finally {
      setStoresLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session?.user.id) void refreshStores();
    else setStores([]);
  }, [session?.user.id, refreshStores]);

  if (authLoading) return <StartupScreen message="Checking your account…" />;
  if (window.location.pathname === "/reset-password" && session) return <ResetPasswordScreen />;
  if (!session) return <AuthScreen />;
  if (storesLoading) return <StartupScreen message="Loading your shop…" />;
  if (storeError && !stores.length) return <StartupScreen message={storeError} onRetry={refreshStores} />;
  if (!stores.length) {
    return <StoreSetupScreen busy={creatingStore} error={storeError} onCreate={async (name, businessType) => {
      setCreatingStore(true);
      setStoreError("");
      try {
        await createStore(name, businessType);
        await refreshStores();
      } catch (error) {
        setStoreError(error instanceof Error ? error.message : "Could not create your shop.");
      } finally {
        setCreatingStore(false);
      }
    }} />;
  }
  return <CloudWorkspace key={stores[0].store_id} store={stores[0]} email={session.user.email ?? ""} onSignOut={() => client.auth.signOut()} />;
}

function StartupScreen({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <main className="auth-shell auth-reset-shell"><section className="auth-card">
    <div className="auth-brand"><BrandMark /><div><strong><BrandWord /></strong><small>YOUR SHOP, IN GOOD HANDS</small></div></div>
    <p className="auth-intro">{message}</p>
    {onRetry && <button className="auth-submit" onClick={onRetry}>Try again <ArrowRight size={17} /></button>}
  </section></main>;
}

function CloudWorkspace({ store, email, onSignOut }: { store: CloudStore; email: string; onSignOut: () => void }) {
  const [initialData, setInitialData] = useState<State | null>(null);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const revisionRef = useRef(0);
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    void loadStoreState(store.store_id).then((loaded) => {
      if (!active) return;
      revisionRef.current = loaded.revision;
      setRevision(loaded.revision);
      setInitialData(loaded.state);
    }).catch((loadError) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "Could not load cloud records.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [store.store_id]);

  const persist = useCallback((state: State) => {
    const task = queue.current.catch(() => undefined).then(async () => {
      const nextRevision = await saveStoreState(store.store_id, state, revisionRef.current);
      revisionRef.current = nextRevision;
      setRevision(nextRevision);
    });
    queue.current = task;
    return task;
  }, [store.store_id]);

  if (loading) return <StartupScreen message="Loading your shop records…" />;
  if (error || !initialData) return <StartupScreen message={error || "Could not load your shop records."} onRetry={() => window.location.reload()} />;
  if (!initialData.settings.businessType) return <BusinessSetupScreen initialType="kirana" onContinue={async (businessType) => {
    const updated = { ...initialData, settings: { ...initialData.settings, businessType } };
    try {
      const nextRevision = await saveStoreState(store.store_id, updated, revisionRef.current);
      revisionRef.current = nextRevision;
      setRevision(nextRevision);
      setInitialData(updated);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save your shop type.");
    }
  }} />;
  return <Workspace key={store.store_id} initialData={initialData} storageMode="cloud" storageLabel={`Cloud sync · v${revision}`} onDataChange={persist} userEmail={email} onSignOut={onSignOut} />;
}

function Workspace({
  initialData,
  storageMode = "local",
  storageLabel,
  onDataChange,
  onPersistenceError,
  userEmail,
  onSignOut,
}: {
  initialData?: State;
  storageMode?: "local" | "cloud";
  storageLabel?: string;
  onDataChange?: (state: State) => Promise<void>;
  onPersistenceError?: (message: string) => void;
  userEmail?: string;
  onSignOut?: () => void;
}) {
  const [initial] = useState(() => {
    if (initialData) return { data: initialData, error: "" };
    try {
      return { data: loadState(), error: "" };
    } catch (e) {
      return {
        data: emptyState,
        error:
          e instanceof Error ? e.message : "Saved records could not be read.",
      };
    }
  });
  const navigate = useNavigate();
  const [data, setData] = useState<State>(initial.data),
    [demoMode, setDemoMode] = useState(false),
    [demoData, setDemoData] = useState<State>(() => makeDemo(initial.data.settings.businessType || "general")),
    [bootError, setBootError] = useState(initial.error),
    [toast, setToast] = useState(""),
    [modal, setModal] = useState<
      "product" | "purchase" | "sale" | "return" | null
    >(null),
    [clearConfirm, setClearConfirm] = useState(false),
    [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    if (bootError) return;
    if (onDataChange) {
      void onDataChange(data).catch((error) => {
        const message = error instanceof Error ? error.message : "Cloud save failed.";
        onPersistenceError?.(message);
        setToast(`Could not sync: ${message}`);
      });
      return;
    }
    try {
      localStorage.setItem("khaata.local.v1", JSON.stringify(data));
    } catch {
      setToast("Could not save on this device. Check browser storage space.");
    }
  }, [data, bootError, onDataChange, onPersistenceError]);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        navigate("/voice");
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [navigate]);
  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3300);
  };
  const displayData = demoMode ? demoData : data;
  const setDisplayData: Dispatch<SetStateAction<State>> = (update) => {
    if (demoMode) setDemoData(update);
    else setData(update);
  };
  const toggleDemoMode = () => {
    if (!demoMode) {
      setDemoData(makeDemo(data.settings.businessType || "general"));
      setDemoMode(true);
      notify("Sample data is on. Your saved shop records are untouched.");
    } else {
      setDemoMode(false);
      notify("Back to your saved shop records.");
    }
  };
  const clearedWorkspace = () => storageMode === "cloud"
    ? { ...emptyState, settings: { ...emptyState.settings, storeName: data.settings.storeName } }
    : resetState();
  const api: StoreApi = {
    data: displayData,
    setData: setDisplayData,
    notify,
    openProduct: () => setModal("product"),
    openTransaction: (kind) => setModal(kind),
    storageMode,
  };
  return (
    <Store.Provider value={api}>
      <div className="app-shell">
        <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
          <div className="brand">
            <BrandMark />
            <div>
              <strong><BrandWord /></strong>
              <small>YOUR SHOP, IN GOOD HANDS</small>
            </div>
            <button
              className="icon-btn close-menu"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
            >
              <X size={19} />
            </button>
          </div>
          <div className="store-switch">
            <div className="store-avatar">
              {displayData.settings.storeName.slice(0, 1).toUpperCase()}
            </div>
            <div className="store-name">
              <span>YOUR STORE</span>
              <strong>{displayData.settings.storeName}</strong>
            </div>
          </div>
          <p className="nav-label">WORKSPACE</p>
          <nav className="side-nav">
            {nav.map(({ to, label, Icon }) => (
              <NavLink
                end={to === "/"}
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `nav-link ${isActive ? "active" : ""}`
                }
              >
                <Icon size={18} />
                <span>{label}</span>
                {to === "/inventory" &&
                  displayData.products.filter(
                    (p) => !p.archived && p.qty <= p.threshold,
                  ).length > 0 && <i className="nav-dot" />}
              </NavLink>
            ))}
          </nav>
          <p className="nav-label tools-label">YOUR ASSISTANT</p>
          <NavLink
            to="/voice"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `voice-nav ${isActive ? "voice-active" : ""}`
            }
          >
            <div className="voice-nav-icon">
              <Sparkles size={17} />
            </div>
            <span>
              <strong>Ask Khaata</strong>
              <small>Talk or type naturally</small>
            </span>
            <ArrowRight size={15} />
          </NavLink>
          <div className="sidebar-bottom">
            <div className="help-box">
              <div className="help-icon">
                <CircleHelp size={17} />
              </div>
              <strong>Here to help</strong>
              <p>Keep your shop running smoothly, one small step at a time.</p>
              <Link to="/voice">
                Talk to Khaata <ArrowRight size={13} />
              </Link>
            </div>
            <NavLink to="/settings" className="settings-link">
              <SettingsIcon size={17} />
              Settings
            </NavLink>
            <div className="profile-row">
              <div className="profile-avatar">RK</div>
              <div>
                <strong>Shop owner</strong>
                <small>{userEmail || "Local workspace"}</small>
              </div>
            </div>
          </div>
        </aside>
        {mobileOpen && (
          <button
            className="mobile-scrim"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          />
        )}
        <main className="main-area">
          <header className="topbar">
            <button
              className="icon-btn open-menu"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div className="breadcrumbs">
              <span>Workspace</span>
              <b>/</b>
              <strong>{pageTitles[useLocation().pathname] || "Khaata"}</strong>
            </div>
            <div className="top-actions">
              <div className="live-mode">
                <i /> {demoMode ? "Sample data · not saved" : storageLabel ?? "Saved on this device"}
              </div>
              <button type="button" className={`sample-toggle ${demoMode ? "sample-toggle-on" : ""}`} aria-pressed={demoMode} onClick={toggleDemoMode}>
                <Sparkles size={16} /> {demoMode ? "Exit demo" : "Try sample data"}
              </button>
              <Link className="help-top" to="/voice">
                <Headphones size={17} />
                <span>Help</span>
              </Link>
              <Link className="ask-top" to="/voice">
                <Mic size={16} />
                <span>Ask Khaata</span>
                <kbd>Ctrl K</kbd>
              </Link>
            </div>
          </header>
          {demoMode && (
            <div className="demo-banner">
              <Sparkles size={15} />
              <span>
                <strong>Demo view</strong> — sample entries are temporary. Your saved products and transactions are safe.
              </span>
              <button onClick={toggleDemoMode}>
                Return to my shop <ArrowRight size={14} />
              </button>
            </div>
          )}
          {bootError && (
            <div className="storage-warning" role="alert">
              <AlertTriangle size={16} />
              <span>
                <strong>{bootError}</strong> Your saved browser data has been
                left untouched. Start an empty store only if you’re ready to
                replace those unreadable records.
              </span>
              <button
                onClick={() => {
                  localStorage.removeItem("khaata.local.v1");
                  setData(emptyState);
                  setBootError("");
                  notify("Started an empty store.");
                }}
              >
                Start empty store
              </button>
            </div>
          )}
          <div className="page-content">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/inventory" element={<Inventory />} />
              <Route
                path="/purchases"
                element={<TransactionsPage kind="purchase" />}
              />
              <Route path="/sales" element={<TransactionsPage kind="sale" />} />
              <Route path="/transactions" element={<Transactions />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/voice" element={<VoicePage />} />
              <Route
                path="/settings"
                element={<Settings key={demoMode ? "sample-settings" : "saved-settings"} onClear={() => demoMode ? notify("Exit demo mode before clearing your saved shop records.") : setClearConfirm(true)} storageMode={storageMode} onSignOut={onSignOut} />}
              />
              <Route path="*" element={<Dashboard />} />
            </Routes>
          </div>
        </main>
        {modal && (
          <Dialog onClose={() => setModal(null)}>
            <div className="modal-head">
              <div>
                <span className="eyebrow">
                  {modal === "product" ? "INVENTORY" : "BUSINESS ACTIVITY"}
                </span>
                <h2>
                  {modal === "product"
                    ? "Add a product"
                    : modal === "purchase"
                      ? "Record a purchase"
                      : modal === "sale"
                        ? "Record a sale"
                        : "Record a return"}
                </h2>
              </div>
              <button
                className="icon-btn"
                onClick={() => setModal(null)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>
            {modal === "product" ? (
              <ProductForm close={() => setModal(null)} />
            ) : modal === "return" ? (
              <ReturnForm close={() => setModal(null)} />
            ) : (
              <TransactionForm kind={modal} close={() => setModal(null)} />
            )}
          </Dialog>
        )}
        {clearConfirm && (
          <Dialog onClose={() => setClearConfirm(false)}>
            <div className="modal-head">
              <div>
                <span className="eyebrow">SHOP RECORDS</span>
                <h2>Clear this shop’s records?</h2>
              </div>
              <button
                className="icon-btn"
                onClick={() => setClearConfirm(false)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>
            <div className="form-body">
              <p className="form-intro">
                This removes the saved products and transactions {storageMode === "cloud" ? "from your shop account" : "from this browser"}. You can’t undo this action.
              </p>
              <div className="form-actions">
                <Button kind="secondary" onClick={() => setClearConfirm(false)}>
                  Keep records
                </Button>
                <Button
                  kind="quiet"
                  onClick={() => {
                    if (demoMode) {
                      setClearConfirm(false);
                      notify("Exit demo mode before clearing your saved shop records.");
                      return;
                    }
                    setData(clearedWorkspace());
                    setClearConfirm(false);
                    notify(storageMode === "cloud" ? "Shop records cleared from Supabase." : "Local records cleared from this browser.");
                  }}
                >
                  Clear records
                </Button>
              </div>
            </div>
          </Dialog>
        )}
        {toast && (
          <div role="status" className="toast">
            <Check size={16} />
            {toast}
          </div>
        )}
      </div>
    </Store.Provider>
  );
}

function PageHead({
  eyebrow,
  title,
  sub,
  action,
}: {
  eyebrow?: string;
  title: string;
  sub?: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-head">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {sub && <p className="page-subtitle">{sub}</p>}
      </div>
      {action && <div className="page-head-actions">{action}</div>}
    </div>
  );
}
function Button({
  children,
  onClick,
  kind = "primary",
  icon,
}: {
  children: ReactNode;
  onClick?: () => void;
  kind?: "primary" | "secondary" | "quiet";
  icon?: ReactNode;
}) {
  return (
    <button
      type={onClick ? "button" : "submit"}
      onClick={onClick}
      className={`button ${kind}`}
    >
      {icon}
      {children}
    </button>
  );
}
function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={`card ${className}`}>{children}</section>;
}
function Stat({
  label,
  value,
  detail,
  Icon,
  tint = "mint",
  trend,
}: {
  label: string;
  value: string;
  detail: string;
  Icon: any;
  tint?: string;
  trend?: string;
}) {
  return (
    <Card className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <span className={`stat-icon ${tint}`}>
          <Icon size={18} />
        </span>
      </div>
      <strong className="stat-value">{value}</strong>
      <div className="stat-detail">
        {trend && (
          <span className="trend">
            <ArrowUpRight size={13} />
            {trend}
          </span>
        )}
        {detail}
      </div>
    </Card>
  );
}
function SectionTitle({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-title">
      <div>
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {action}
    </div>
  );
}
function Empty({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Package size={21} />
      </div>
      <strong>{title}</strong>
      <p>{body}</p>
      {action}
    </div>
  );
}
function Dialog({
  children,
  onClose,
}: {
  children: ReactNode;
  onClose: () => void;
}) {
  useEffect(() => {
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = old;
      window.removeEventListener("keydown", key);
    };
  }, [onClose]);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal" role="dialog" aria-modal="true">
        {children}
      </div>
    </div>
  );
}

function Dashboard() {
  const { data, openProduct, openTransaction } = useStore();
  const today = summary(data);
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const month = summary(data, monthStart, new Date());
  const products = data.products.filter((p) => !p.archived);
  const low = products.filter((p) => p.qty <= p.threshold);
  const stockValue = products.reduce((n, p) => n + p.qty * p.cost, 0);
  const [period, setPeriod] = useState("7 days");
  const chart = useMemo(() => {
    const days = period === "30 days" ? 30 : 7;
    return Array.from({ length: days }, (_, idx) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (days - 1 - idx));
      const end = new Date(d);
      end.setDate(end.getDate() + 1);
      const entries = data.transactions.filter(
          (t) => new Date(t.createdAt) >= d && new Date(t.createdAt) < end,
        ),
        sales = entries.filter((t) => t.type === "sale"),
        returns = entries.filter((t) => t.type === "return");
      return {
        day: new Intl.DateTimeFormat("en-IN", {
          day: "numeric",
          month: days === 7 ? undefined : "short",
        }).format(d),
        revenue:
          sales.reduce((n, t) => n + t.total, 0) -
          returns.reduce((n, t) => n + t.total, 0),
        cost:
          sales.reduce(
            (n, t) => n + t.lines.reduce((a, l) => a + l.qty * l.unitCost, 0),
            0,
          ) -
          returns
            .filter((t) => t.restock)
            .reduce(
              (n, t) => n + t.lines.reduce((a, l) => a + l.qty * l.unitCost, 0),
              0,
            ),
      };
    });
  }, [data.transactions, period]);
  return (
    <>
      <PageHead
        eyebrow={new Intl.DateTimeFormat("en-IN", {
          weekday: "long",
          day: "numeric",
          month: "long",
        })
          .format(new Date())
          .toUpperCase()}
        title={`Good morning, ${data.settings.storeName.split(/[ ’']/)[0] || "there"}`}
        sub="Here’s what’s happening at your shop today."
        action={
          <>
            <Button
              kind="secondary"
              icon={<Plus size={17} />}
              onClick={openProduct}
            >
              Add product
            </Button>
            <Button
              icon={<ShoppingCart size={17} />}
              onClick={() => openTransaction("sale")}
            >
              Record a sale
            </Button>
          </>
        }
      />
      <div className="stats-grid">
        <Stat
          label="Sales today"
          value={money(today.revenue)}
          detail={`${today.transactions} transactions today`}
          Icon={CreditCard}
          trend={today.revenue ? "Recorded today" : ""}
        />
        <Stat
          label="Gross profit today"
          value={money(today.grossProfit)}
          detail="Sales less product cost"
          Icon={TrendingUp}
          tint="blue"
        />
        <Stat
          label="Items in stock"
          value={products
            .reduce((n, p) => n + p.qty, 0)
            .toLocaleString("en-IN")}
          detail={`${products.length} products in your shop`}
          Icon={Package}
          tint="amber"
        />
        <Stat
          label="Stock at cost"
          value={money(stockValue)}
          detail="Based on average purchase cost"
          Icon={ShoppingBag}
          tint="purple"
        />
      </div>
      <div className="dashboard-grid">
        <Card className="chart-card">
          <div className="card-heading">
            <div>
              <h2>Sales over time</h2>
              <p>Daily revenue and product cost</p>
            </div>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              aria-label="Chart period"
            >
              <option>7 days</option>
              <option>30 days</option>
            </select>
          </div>
          <div className="chart-legend">
            <span>
              <i className="legend-revenue" /> Sales revenue
            </span>
            <span>
              <i className="legend-cost" /> Product cost
            </span>
            <b>
              {money(month.revenue)} <small>this month</small>
            </b>
          </div>
          <div className="chart-wrap">
            {data.transactions.some((t) => t.type === "sale") ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chart}
                  margin={{ top: 12, right: 4, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="#245C3A"
                        stopOpacity={0.18}
                      />
                      <stop offset="95%" stopColor="#245C3A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#edf0ec" />
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#929a93" }}
                    dy={12}
                  />
                  <Tooltip
                    formatter={(v) => money(Number(v))}
                    contentStyle={{
                      border: "1px solid #e8ebe7",
                      borderRadius: 12,
                      fontSize: 12,
                      boxShadow: "0 8px 24px #17231a12",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Sales revenue"
                    stroke="#245C3A"
                    strokeWidth={2.5}
                    fill="url(#rev)"
                  />
                  <Area
                    type="monotone"
                    dataKey="cost"
                    name="Product cost"
                    stroke="#a8b5ac"
                    strokeWidth={1.5}
                    fill="transparent"
                    strokeDasharray="4 5"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="chart-empty">
                <div className="chart-empty-mark">
                  <BarChart3 size={22} />
                </div>
                <strong>Your sales will show up here</strong>
                <span>Record your first sale to see your day take shape.</span>
              </div>
            )}
          </div>
        </Card>
        <Card className="summary-card">
          <div className="card-heading">
            <div>
              <h2>A quick look</h2>
              <p>Your store at a glance</p>
            </div>
            <span className="today-pill">TODAY</span>
          </div>
          <div className="quick-metric">
            <div className="quick-icon mint">
              <ArrowUpRight size={17} />
            </div>
            <div>
              <span>Monthly revenue</span>
              <b>{money(month.revenue)}</b>
            </div>
            <small>this month</small>
          </div>
          <div className="quick-metric">
            <div className="quick-icon sand">
              <ShoppingCart size={16} />
            </div>
            <div>
              <span>Stock purchased</span>
              <b>{money(month.purchaseSpend)}</b>
            </div>
            <small>this month</small>
          </div>
          <div className="quick-metric">
            <div className="quick-icon sky">
              <Package size={16} />
            </div>
            <div>
              <span>Products sold</span>
              <b>{today.itemsSold} items</b>
            </div>
            <small>today</small>
          </div>
          <div className="quick-metric">
            <div className="quick-icon lavender">
              <TrendingUp size={16} />
            </div>
            <div>
              <span>Gross profit</span>
              <b>{money(month.grossProfit)}</b>
            </div>
            <small>this month</small>
          </div>
        </Card>
      </div>
      <div className="dashboard-lower">
        <Card className="low-card">
          <SectionTitle
            title="Needs a little attention"
            sub="Products at or below their restock level"
            action={
              <Link className="text-link" to="/inventory">
                View inventory <ArrowRight size={14} />
              </Link>
            }
          />
          {low.length ? (
            <div className="product-mini-list">
              {low.slice(0, 4).map((p) => (
                <ProductMini key={p.id} product={p} warning />
              ))}
            </div>
          ) : (
            <Empty
              title="All stocked up"
              body="Nothing is running low right now."
            />
          )}
        </Card>
        <Card className="activity-card">
          <SectionTitle
            title="Recent activity"
            sub="The latest from your shop"
            action={
              <Link className="text-link" to="/transactions">
                See all <ArrowRight size={14} />
              </Link>
            }
          />
          {data.transactions.length ? (
            <div className="activity-list">
              {data.transactions.slice(0, 4).map((t) => (
                <TxRow key={t.id} tx={t} />
              ))}
            </div>
          ) : (
            <Empty
              title="A fresh start"
              body="Purchases and sales will appear here as you record them."
            />
          )}
        </Card>
      </div>
    </>
  );
}

function ProductMini({
  product,
  warning = false,
}: {
  product: Product;
  warning?: boolean;
}) {
  return (
    <div className="product-mini">
      <div className={`product-thumb ${colorFor(product.name)}`}>
        {product.name.slice(0, 1).toUpperCase()}
      </div>
      <div className="product-mini-name">
        <strong>{product.name}</strong>
        <span>
          {product.category} · {product.size || "One size"}
          {product.colour ? ` · ${product.colour}` : ""}
        </span>
      </div>
      <div className={`qty-label ${warning ? "qty-warning" : ""}`}>
        <strong>{product.qty}</strong>
        <span>in stock</span>
      </div>
    </div>
  );
}
function colorFor(name: string) {
  const n = name.charCodeAt(0) % 4;
  return ["thumb-green", "thumb-blue", "thumb-peach", "thumb-lilac"][n];
}
function TxRow({ tx }: { tx: State["transactions"][number] }) {
  const icon =
    tx.type === "sale" ? (
      <ArrowUpRight size={16} />
    ) : tx.type === "purchase" ? (
      <ArrowDownRight size={16} />
    ) : (
      <Activity size={16} />
    );
  const label = tx.note?.includes("Sample")
    ? `Sample ${tx.type}`
    : tx.type.charAt(0).toUpperCase() + tx.type.slice(1);
  return (
    <div className="tx-row">
      <div className={`tx-icon ${tx.type}`}>{icon}</div>
      <div className="tx-name">
        <strong>{label}</strong>
        <span>
          {tx.lines.map((l) => l.productName).join(", ")} ·{" "}
          {dateLabel(tx.createdAt)}
        </span>
      </div>
      <strong className={`tx-amount ${tx.type === "sale" ? "positive" : ""}`}>
        {tx.type === "sale" ? "+" : ""}
        {money(tx.total)}
      </strong>
    </div>
  );
}

function Inventory() {
  const { data, openProduct } = useStore();
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState("All stock"),
    [adjust, setAdjust] = useState<Product | null>(null),
    [edit, setEdit] = useState<Product | null>(null);
  const products = data.products
    .filter(
      (p) =>
        (filter === "Archived" ? p.archived : !p.archived) &&
        `${p.name} ${p.category} ${p.size} ${p.colour} ${p.collection}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .filter(
      (p) =>
        ["All stock", "Archived"].includes(filter) ||
        (filter === "Low stock" && p.qty <= p.threshold) ||
        (filter === "In stock" && p.qty > p.threshold) ||
        (filter === "Out of stock" && p.qty === 0),
    );
  const val = data.products
    .filter((p) => !p.archived)
    .reduce((n, p) => n + p.qty * p.cost, 0);
  return (
    <>
      <PageHead
        eyebrow="YOUR PRODUCTS"
        title="Inventory"
        sub={`${data.products.filter((p) => !p.archived).length} products · ${money(val)} current stock value`}
        action={
          <Button icon={<Plus size={17} />} onClick={openProduct}>
            Add product
          </Button>
        }
      />
      <Card className="inventory-card">
        <div className="table-toolbar">
          <label className="search-field">
            <Search size={17} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products, sizes, colours…"
            />
          </label>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filter stock"
          >
            <option>All stock</option>
            <option>In stock</option>
            <option>Low stock</option>
            <option>Out of stock</option>
            <option>Archived</option>
          </select>
        </div>
        {products.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>PRODUCT</th>
                  <th>COLLECTION</th>
                  <th>STOCK</th>
                  <th>BUYING COST</th>
                  <th>SELLING PRICE</th>
                  <th>STATUS</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td data-label="Product">
                      <div className="table-product">
                        <div className={`product-thumb ${colorFor(p.name)}`}>
                          {p.name.slice(0, 1)}
                        </div>
                        <span>
                          <strong>{p.name}</strong>
                          <small>
                            {[p.size, p.colour].filter(Boolean).join(" · ") ||
                              p.category}
                          </small>
                        </span>
                      </div>
                    </td>
                    <td data-label="Collection">{p.collection || "—"}</td>
                    <td data-label="Available stock">
                      <strong>{p.qty}</strong>
                      <small className="muted"> units</small>
                    </td>
                    <td data-label="Buying cost">{money(p.cost)}</td>
                    <td data-label="Selling price">{money(p.price)}</td>
                    <td data-label="Stock status">
                      <span
                        className={`stock-badge ${p.archived ? "archived" : p.qty === 0 ? "out" : p.qty <= p.threshold ? "low" : "in"}`}
                      >
                        <i />
                        {p.archived
                          ? "Archived"
                          : p.qty === 0
                            ? "Out of stock"
                            : p.qty <= p.threshold
                              ? "Low stock"
                              : "In stock"}
                      </span>
                    </td>
                    <td data-label="Actions">
                      <div className="row-actions">
                        <button
                          className="small-action"
                          onClick={() => setEdit(p)}
                        >
                          Edit
                        </button>
                        {!p.archived && (
                          <button
                            className="small-action"
                            onClick={() => setAdjust(p)}
                          >
                            Change stock
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="No matching products"
            body={
              search || filter !== "All stock"
                ? "Try a different search or filter."
                : "Add a product to start tracking what’s on your shelves."
            }
            action={
              !search ? (
                <Button onClick={openProduct} icon={<Plus size={16} />}>
                  Add product
                </Button>
              ) : undefined
            }
          />
        )}
      </Card>
      <p className="inventory-footnote">
        <span>
          <i className="green-dot" /> Stock quantity
        </span>{" "}
        Buying cost uses the weighted average of recorded purchases. Stock
        changes are kept in your transaction history.
      </p>
      {adjust && (
        <Dialog onClose={() => setAdjust(null)}>
          <div className="modal-head">
            <div>
              <span className="eyebrow">CHANGE STOCK</span>
              <h2>Change {adjust.name}</h2>
            </div>
            <button
              className="icon-btn"
              onClick={() => setAdjust(null)}
              aria-label="Close"
            >
              <X size={19} />
            </button>
          </div>
          <AdjustForm product={adjust} close={() => setAdjust(null)} />
        </Dialog>
      )}
      {edit && (
        <Dialog onClose={() => setEdit(null)}>
          <div className="modal-head">
            <div>
              <span className="eyebrow">PRODUCT DETAILS</span>
              <h2>Edit product</h2>
            </div>
            <button
              className="icon-btn"
              onClick={() => setEdit(null)}
              aria-label="Close"
            >
              <X size={19} />
            </button>
          </div>
          <ProductForm initial={edit} close={() => setEdit(null)} />
        </Dialog>
      )}
    </>
  );
}
function ProductForm({
  close,
  initial,
}: {
  close: () => void;
  initial?: Product;
}) {
  const { data, setData, notify } = useStore();
  const [error, setError] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") || "").trim();
    const cost = Number(f.get("cost")),
      price = Number(f.get("price")),
      threshold = Number(f.get("threshold") ?? 3);
    if (!name || cost < 0 || price < 0 || threshold < 0) {
      setError("Add a name and valid prices and stock level.");
      return;
    }
    if (initial) {
      const updated = {
        ...initial,
        name,
        category: String(f.get("category") || "Other"),
        collection: String(f.get("collection") || ""),
        description: String(f.get("description") || ""),
        size: String(f.get("size") || ""),
        colour: String(f.get("colour") || ""),
        cost: initial.qty === 0 ? rupeesToPaise(cost) : initial.cost,
        price: rupeesToPaise(price),
        threshold,
        updatedAt: new Date().toISOString(),
      };
      setData((s) => ({
        ...s,
        products: s.products.map((p) => (p.id === initial.id ? updated : p)),
        sampleData: false,
      }));
      notify(
        `${name} updated. ${initial.qty > 0 ? "Recorded average buying cost is preserved." : ""}`,
      );
      close();
      return;
    }
    const product: Product = {
      id: makeId(),
      name,
      category: String(f.get("category") || "Other"),
      collection: String(f.get("collection") || ""),
      description: String(f.get("description") || ""),
      size: String(f.get("size") || ""),
      colour: String(f.get("colour") || ""),
      qty: 0,
      cost: rupeesToPaise(cost),
      price: rupeesToPaise(price),
      threshold,
      archived: false,
      updatedAt: new Date().toISOString(),
    };
    setData((s) => ({
      ...s,
      products: [product, ...s.products],
      sampleData: false,
    }));
    notify(`${name} added. Record a purchase to add stock.`);
    close();
  }
  function archive() {
    if (!initial) return;
    const archived = !initial.archived;
    setData((s) => ({
      ...s,
      products: s.products.map((p) =>
        p.id === initial.id
          ? { ...p, archived, updatedAt: new Date().toISOString() }
          : p,
      ),
      sampleData: false,
    }));
    notify(
      archived
        ? `${initial.name} archived. Its history is preserved.`
        : `${initial.name} restored to inventory.`,
    );
    close();
  }
  const sizeLabel = data.settings.businessType === "kirana" ? "Pack / unit size" : data.settings.businessType === "footwear" ? "Footwear size" : data.settings.businessType === "clothing" ? "Clothing size" : "Size / variant";
  return (
    <form className="form-body" onSubmit={submit}>
      <p className="form-intro">
        {initial
          ? "Update the details for this product. Recorded stock and purchase costs stay in its history."
          : "Add the details people use to recognise this item. You can add stock with a purchase afterward."}
      </p>
      <label>
        Product name
        <input
          name="name"
          autoFocus
          placeholder="e.g. Cotton trousers"
          defaultValue={initial?.name}
          required
          maxLength={90}
        />
      </label>
      <div className="form-grid">
        <label>
          Category
          <input
            name="category"
            placeholder="e.g. Trousers"
            defaultValue={initial?.category}
          />
        </label>
        <label>
          {data.settings.businessType === "kirana" ? "Brand" : "Collection / style"}
          <input
            name="collection"
            placeholder={data.settings.businessType === "kirana" ? "e.g. Tata, Amul" : "e.g. Festive collection"}
            defaultValue={initial?.collection}
          />
        </label>
      </div>
      <div className="form-grid">
        <label>
          {sizeLabel}
          <input
            name="size"
            placeholder={data.settings.businessType === "kirana" ? "e.g. 1 kg, 500 ml, 10 pcs" : data.settings.businessType === "footwear" ? "e.g. UK 7, EU 40" : "e.g. S, M, 32"}
            defaultValue={initial?.size}
          />
        </label>
        <label>
          Colour
          <input
            name="colour"
            placeholder="e.g. Navy blue"
            defaultValue={initial?.colour}
          />
        </label>
      </div>
      <div className="form-grid">
        <label>
          {initial && initial.qty > 0 ? "Average buying cost" : "Buying cost"}{" "}
          (₹)
          <input
            name="cost"
            type="number"
            min="0"
            step="0.01"
            defaultValue={initial ? initial.cost / 100 : 0}
            disabled={Boolean(initial && initial.qty > 0)}
            required
          />
        </label>
        <label>
          Selling price (₹)
          <input
            name="price"
            type="number"
            min="0"
            step="0.01"
            defaultValue={initial ? initial.price / 100 : 0}
            required
          />
        </label>
      </div>
      <div className="form-grid">
        <label>
          Low-stock reminder
          <input
            name="threshold"
            type="number"
            min="0"
            step="1"
            defaultValue={initial?.threshold ?? 3}
          />
        </label>
        <label>
          Description <span className="optional">optional</span>
          <input
            name="description"
            placeholder="A short note"
            defaultValue={initial?.description}
          />
        </label>
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="form-actions">
        {initial && (
          <Button kind="quiet" onClick={archive}>
            {initial.archived ? "Restore product" : "Archive"}
          </Button>
        )}
        <Button kind="secondary" onClick={close}>
          Cancel
        </Button>
        <Button icon={initial ? <Check size={16} /> : <Plus size={16} />}>
          {initial ? "Save changes" : "Add product"}
        </Button>
      </div>
    </form>
  );
}

function TransactionForm({
  kind,
  close,
}: {
  kind: "purchase" | "sale";
  close: () => void;
}) {
  const { data, setData, notify } = useStore();
  const available = data.products.filter((p) => !p.archived);
  type Row = { productId: string; qty: string; price: string };
  const initial = available[0];
  const [rows, setRows] = useState<Row[]>(
      initial
        ? [
            {
              productId: initial.id,
              qty: "1",
              price: String(
                (kind === "sale" ? initial.price : initial.cost) / 100,
              ),
            },
          ]
        : [],
    ),
    [error, setError] = useState(""),
    [prepared, setPrepared] = useState<State | null>(null),
    [idempotencyKey] = useState(makeId);
  function update(index: number, key: keyof Row, value: string) {
    setRows((current) =>
      current.map((r, i) => (i === index ? { ...r, [key]: value } : r)),
    );
  }
  function addRow() {
    const product = available[0];
    if (product)
      setRows((current) => [
        ...current,
        {
          productId: product.id,
          qty: "1",
          price: String((kind === "sale" ? product.price : product.cost) / 100),
        },
      ]);
  }
  function review(e: FormEvent) {
    e.preventDefault();
    try {
      const draft: TxDraftLine[] = rows.map((r) => ({
        productId: r.productId,
        qty: Number(r.qty),
        unitPrice: rupeesToPaise(Number(r.price)),
      }));
      setPrepared(commitTransaction(data, kind, draft, idempotencyKey));
      setError("");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Please check the transaction details.",
      );
    }
  }
  function save() {
    if (!prepared) return;
    setData(prepared);
    notify(
      kind === "sale"
        ? "Sale recorded and stock updated."
        : "Purchase recorded and stock added.",
    );
    close();
  }
  return (
    <form className="form-body" onSubmit={review}>
      <p className="form-intro">
        {kind === "sale"
          ? "Stock is checked before you confirm."
          : "Stock and average buying cost update together when you confirm."}
      </p>
      {prepared ? (
        <>
          <div className="review-box">
            <strong>Please check these details</strong>
            {prepared.transactions[0].lines.map((line, index) => (
              <div className="review-line" key={`${line.productId}-${index}`}>
                <span>
                  {line.qty} × {line.productName}
                  {line.size ? ` · ${line.size}` : ""}
                  {line.colour ? ` · ${line.colour}` : ""}
                </span>
                <b>{money(line.total)}</b>
              </div>
            ))}
            <div className="transaction-total">
              <span>{kind === "sale" ? "Sale total" : "Purchase total"}</span>
              <strong>{money(prepared.transactions[0].total)}</strong>
            </div>
          </div>
          <div className="form-actions">
            <Button kind="secondary" onClick={() => setPrepared(null)}>
              Edit details
            </Button>
            <Button icon={<Check size={16} />} onClick={save}>
              Confirm & save
            </Button>
          </div>
        </>
      ) : (
        <>
          {available.length ? (
            rows.length ? (
              <>
                {rows.map((row, index) => (
                  <div className="transaction-line" key={index}>
                    <label>
                      Product {rows.length > 1 ? index + 1 : ""}
                      <select
                        required
                        value={row.productId}
                        onChange={(e) => {
                          const next = available.find(
                            (p) => p.id === e.target.value,
                          );
                          update(index, "productId", e.target.value);
                          if (next)
                            update(
                              index,
                              "price",
                              String(
                                (kind === "sale" ? next.price : next.cost) /
                                  100,
                              ),
                            );
                        }}
                      >
                        {available.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name} · {x.size || "One size"}
                            {x.colour ? ` · ${x.colour}` : ""} ({x.qty} in
                            stock)
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="form-grid">
                      <label>
                        Quantity
                        <input
                          required
                          type="number"
                          min="1"
                          step="1"
                          value={row.qty}
                          onChange={(e) => update(index, "qty", e.target.value)}
                        />
                      </label>
                      <label>
                        {kind === "sale" ? "Selling" : "Buying"} price each (₹)
                        <input
                          required
                          type="number"
                          min="0"
                          step="0.01"
                          value={row.price}
                          onChange={(e) =>
                            update(index, "price", e.target.value)
                          }
                        />
                      </label>
                    </div>
                    {rows.length > 1 && (
                      <button
                        type="button"
                        className="remove-line"
                        onClick={() =>
                          setRows(rows.filter((_, i) => i !== index))
                        }
                      >
                        Remove item
                      </button>
                    )}
                  </div>
                ))}
                <Button
                  kind="secondary"
                  icon={<Plus size={15} />}
                  onClick={addRow}
                >
                  Add another item
                </Button>
                <div className="transaction-total">
                  <span>
                    {kind === "sale" ? "Sale total" : "Purchase total"}
                  </span>
                  <strong>
                    {money(
                      rows.reduce(
                        (n, r) =>
                          n +
                          rupeesToPaise(
                            (Number(r.qty) || 0) * (Number(r.price) || 0),
                          ),
                        0,
                      ),
                    )}
                  </strong>
                </div>
              </>
            ) : (
              <Empty
                title="Add a product first"
                body="Once your products are listed, you can record purchases and sales."
              />
            )
          ) : null}
          {error && <p className="form-error">{error}</p>}
          <div className="form-actions">
            <Button kind="secondary" onClick={close}>
              Cancel
            </Button>
            <Button icon={<ArrowRight size={16} />}>Review details</Button>
          </div>
        </>
      )}
    </form>
  );
}

function ReturnForm({ close }: { close: () => void }) {
  const { data, setData, notify } = useStore();
  const sales = data.transactions.filter((t) => t.type === "sale");
  const [saleId, setSaleId] = useState(sales[0]?.id || ""),
    sale = sales.find((t) => t.id === saleId),
    [productId, setProductId] = useState(sale?.lines[0]?.productId || ""),
    line = sale?.lines.find((l) => l.productId === productId),
    [qty, setQty] = useState("1"),
    [refund, setRefund] = useState(String((line?.unitPrice || 0) / 100)),
    [restock, setRestock] = useState(true),
    [error, setError] = useState(""),
    [prepared, setPrepared] = useState<State | null>(null),
    [key] = useState(makeId);
  function chooseSale(id: string) {
    const next = sales.find((t) => t.id === id);
    setSaleId(id);
    setProductId(next?.lines[0]?.productId || "");
    setQty("1");
    setRefund(String((next?.lines[0]?.unitPrice || 0) / 100));
    setPrepared(null);
  }
  function review(e: FormEvent) {
    e.preventDefault();
    if (!sale) {
      setError("Choose the original sale first.");
      return;
    }
    try {
      setPrepared(
        recordReturn(
          data,
          sale.id,
          productId,
          Number(qty),
          rupeesToPaise(Number(refund)),
          restock,
          key,
        ),
      );
      setError("");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Please check the return details.",
      );
    }
  }
  function save() {
    if (!prepared) return;
    setData(prepared);
    notify("Return recorded. Sales totals and stock have been updated.");
    close();
  }
  return (
    <form className="form-body" onSubmit={review}>
      <p className="form-intro">
        Choose the original sale so the returned quantity is checked against its
        records.
      </p>
      {sales.length ? (
        prepared ? (
          <>
            <div className="review-box">
              <strong>Check this return</strong>
              <div className="review-line">
                <span>
                  {qty} × {line?.productName} · refund
                </span>
                <b>{money(rupeesToPaise(Number(refund) * Number(qty)))}</b>
              </div>
              <div className="review-line">
                <span>
                  Stock{" "}
                  {restock
                    ? "will be returned to inventory"
                    : "will not be changed"}
                </span>
              </div>
            </div>
            <div className="form-actions">
              <Button kind="secondary" onClick={() => setPrepared(null)}>
                Edit details
              </Button>
              <Button icon={<Check size={16} />} onClick={save}>
                Confirm return
              </Button>
            </div>
          </>
        ) : (
          <>
            <label>
              Original sale
              <select
                value={saleId}
                onChange={(e) => chooseSale(e.target.value)}
              >
                {sales.map((s) => (
                  <option key={s.id} value={s.id}>
                    {dateLabel(s.createdAt)} · {money(s.total)} ·{" "}
                    {s.lines.map((l) => l.productName).join(", ")}
                  </option>
                ))}
              </select>
            </label>
            {sale && (
              <>
                <label>
                  Item returned
                  <select
                    value={productId}
                    onChange={(e) => {
                      const chosen = sale.lines.find(
                        (l) => l.productId === e.target.value,
                      );
                      setProductId(e.target.value);
                      setQty("1");
                      setRefund(String((chosen?.unitPrice || 0) / 100));
                    }}
                  >
                    {sale.lines.map((l) => (
                      <option key={l.productId} value={l.productId}>
                        {l.productName} · sold {l.qty}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="form-grid">
                  <label>
                    Quantity returned
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={qty}
                      onChange={(e) => setQty(e.target.value)}
                      required
                    />
                  </label>
                  <label>
                    Refund per item (₹)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={refund}
                      onChange={(e) => setRefund(e.target.value)}
                      required
                    />
                  </label>
                </div>
                <label className="checkbox-field">
                  <input
                    type="checkbox"
                    checked={restock}
                    onChange={(e) => setRestock(e.target.checked)}
                  />{" "}
                  Add returned items back to sellable stock
                </label>
              </>
            )}
            {error && <p className="form-error">{error}</p>}
            <div className="form-actions">
              <Button kind="secondary" onClick={close}>
                Cancel
              </Button>
              <Button icon={<ArrowRight size={16} />}>Review return</Button>
            </div>
          </>
        )
      ) : (
        <Empty
          title="No sales to return"
          body="Record a sale first. Then you can link a return to its original sale."
        />
      )}
    </form>
  );
}
function AdjustForm({
  product,
  close,
}: {
  product: Product;
  close: () => void;
}) {
  const { data, setData, notify } = useStore();
  const [delta, setDelta] = useState(""),
    [note, setNote] = useState(""),
    [error, setError] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    try {
      const next = adjustStock(
        data,
        product.id,
        Number(delta),
        note.trim() || "Manual stock adjustment",
      );
      setData(next);
      notify("Stock adjustment recorded.");
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not adjust stock.");
    }
  }
  return (
    <form className="form-body" onSubmit={submit}>
      <p className="form-intro">
        Current stock: <strong>{product.qty} units</strong>. Use a positive
        number to add stock, or a negative number to remove it.
      </p>
      <label>
        Change in quantity
        <input
          autoFocus
          type="number"
          step="1"
          value={delta}
          onChange={(e) => setDelta(e.target.value)}
          placeholder="e.g. 3 or −2"
          required
        />
      </label>
      <label>
        Reason
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Count correction, damaged item"
        />
      </label>
      {error && <p className="form-error">{error}</p>}
      <div className="form-actions">
        <Button kind="secondary" onClick={close}>
          Cancel
        </Button>
        <Button icon={<Check size={16} />}>Save adjustment</Button>
      </div>
    </form>
  );
}

function TransactionsPage({ kind }: { kind: "purchase" | "sale" }) {
  const { data, openTransaction } = useStore();
  const txs = data.transactions.filter((t) => t.type === kind);
  const isSale = kind === "sale";
  return (
    <>
      <PageHead
        eyebrow={isSale ? "MONEY COMING IN" : "STOCK COMING IN"}
        title={isSale ? "Sales" : "Purchases"}
        sub={
          isSale
            ? "Record what leaves the shop and keep stock in sync."
            : "Record new stock and what you paid for it."
        }
        action={
          <>
            {isSale && (
              <Button
                kind="secondary"
                onClick={() => openTransaction("return")}
              >
                Record a return
              </Button>
            )}
            <Button
              onClick={() => openTransaction(kind)}
              icon={<Plus size={17} />}
            >
              {isSale ? "Record a sale" : "Record a purchase"}
            </Button>
          </>
        }
      />
      <div className="stats-grid three-stats">
        <Stat
          label={isSale ? "Revenue today" : "Bought today"}
          value={money(summary(data)[isSale ? "revenue" : "purchaseSpend"])}
          detail="Based on today’s records"
          Icon={isSale ? CreditCard : ShoppingCart}
        />
        <Stat
          label={isSale ? "Gross profit today" : "Items purchased"}
          value={
            isSale
              ? money(summary(data).grossProfit)
              : String(
                  txs
                    .filter(
                      (t) =>
                        new Date(t.createdAt).toDateString() ===
                        new Date().toDateString(),
                    )
                    .reduce(
                      (n, t) => n + t.lines.reduce((a, l) => a + l.qty, 0),
                      0,
                    ),
                )
          }
          detail={isSale ? "Sales less product cost" : "Units recorded today"}
          Icon={TrendingUp}
          tint="blue"
        />
        <Stat
          label="This month"
          value={money(
            summary(
              data,
              new Date(new Date().getFullYear(), new Date().getMonth(), 1),
              new Date(),
            )[isSale ? "revenue" : "purchaseSpend"],
          )}
          detail={isSale ? "Sales revenue" : "Purchase expenditure"}
          Icon={Activity}
          tint="amber"
        />
      </div>
      <Card className="list-card">
        <SectionTitle
          title={isSale ? "Recent sales" : "Recent purchases"}
          sub={`${txs.length} ${kind}${txs.length === 1 ? "" : "s"} recorded`}
        />
        {txs.length ? (
          <div className="activity-list spacious">
            {txs.map((tx) => (
              <TxRow key={tx.id} tx={tx} />
            ))}
          </div>
        ) : (
          <Empty
            title={`No ${kind}s yet`}
            body={
              isSale
                ? "Your sales will appear here when you record them."
                : "Purchases will appear here when you add new stock."
            }
            action={
              <Button
                onClick={() => openTransaction(kind)}
                icon={<Plus size={16} />}
              >
                Record a {kind}
              </Button>
            }
          />
        )}
      </Card>
    </>
  );
}

function Transactions() {
  const { data } = useStore();
  const [filter, setFilter] = useState("All activity"),
    [q, setQ] = useState("");
  const txs = data.transactions.filter(
    (t) =>
      (filter === "All activity" || filter === t.type) &&
      (!q ||
        `${t.id} ${t.note || ""} ${t.lines.map((l) => l.productName).join(" ")}`
          .toLowerCase()
          .includes(q.toLowerCase())),
  );
  return (
    <>
      <PageHead
        eyebrow="YOUR SHOP’S PAPER TRAIL"
        title="Transactions"
        sub="Purchases, sales and stock changes, all in one place."
      />
      <Card className="list-card">
        <div className="table-toolbar">
          <label className="search-field">
            <Search size={17} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by product or note…"
            />
          </label>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filter transactions"
          >
            <option>All activity</option>
            <option value="sale">Sales</option>
            <option value="purchase">Purchases</option>
            <option value="adjustment">Adjustments</option>
          </select>
        </div>
        {txs.length ? (
          <div className="activity-list spacious">
            {txs.map((t) => (
              <TxRow key={t.id} tx={t} />
            ))}
          </div>
        ) : (
          <Empty
            title="No activity matches"
            body="Try a different filter or search."
          />
        )}
      </Card>
    </>
  );
}

function Reports() {
  const { data } = useStore();
  const [range, setRange] = useState("This month");
  const from =
    range === "This month"
      ? new Date(new Date().getFullYear(), new Date().getMonth(), 1)
      : range === "This week"
        ? new Date(Date.now() - 7 * 86400000)
        : new Date(0);
  const report = summary(data, from, new Date());
  const totals = data.transactions
    .filter((t) => t.type === "sale" || t.type === "return")
    .filter((t) => new Date(t.createdAt) >= from)
    .flatMap((t) =>
      t.lines.map((l) => ({ ...l, returned: t.type === "return" })),
    )
    .reduce<Record<string, { name: string; qty: number; revenue: number }>>(
      (a, l) => {
        a[l.productId] ??= { name: l.productName, qty: 0, revenue: 0 };
        a[l.productId].qty += l.returned ? -l.qty : l.qty;
        a[l.productId].revenue += l.returned ? -l.total : l.total;
        return a;
      },
      {},
    );
  const best = Object.values(totals)
    .filter((x) => x.qty > 0)
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);
  return (
    <>
      <PageHead
        eyebrow="KNOW YOUR BUSINESS"
        title="Reports & insights"
        sub="A clearer picture, based on your recorded shop activity."
        action={
          <select
            className="range-select"
            value={range}
            onChange={(e) => setRange(e.target.value)}
          >
            <option>This month</option>
            <option>This week</option>
            <option>All time</option>
          </select>
        }
      />
      <div className="stats-grid">
        <Stat
          label="Sales revenue"
          value={money(report.revenue)}
          detail={range.toLowerCase()}
          Icon={ArrowUpRight}
        />
        <Stat
          label="Cost of products sold"
          value={money(report.cogs)}
          detail="At recorded average cost"
          Icon={ShoppingBag}
          tint="blue"
        />
        <Stat
          label="Gross profit"
          value={money(report.grossProfit)}
          detail="Revenue less product cost"
          Icon={TrendingUp}
          tint="mint"
        />
        <Stat
          label="Purchase expenditure"
          value={money(report.purchaseSpend)}
          detail="Stock purchases in period"
          Icon={ShoppingCart}
          tint="amber"
        />
      </div>
      <div className="reports-grid">
        <Card className="report-explainer">
          <div className="report-icon">
            <TrendingUp size={19} />
          </div>
          <h2>What these numbers mean</h2>
          <p>
            <strong>Sales revenue</strong> is the money recorded from sales,
            less recorded refunds.
          </p>
          <p>
            <strong>Cost of products sold</strong> is the recorded purchase cost
            of the units sold, less restocked returns.
          </p>
          <p>
            <strong>Gross profit</strong> is sales revenue minus product cost.
            It does not include rent, wages or other shop expenses.
          </p>
          <div className="report-note">
            <AlertTriangle size={16} />
            <span>
              Only recorded activity is included. Older purchases made before
              Khaata won’t appear here.
            </span>
          </div>
        </Card>
        <Card className="best-card">
          <SectionTitle
            title="Top-selling products"
            sub="By net units sold in this period"
          />
          {best.length ? (
            <div className="rank-list">
              {best.map((p, i) => (
                <div className="rank-row" key={p.name}>
                  <span className="rank-number">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className={`product-thumb ${colorFor(p.name)}`}>
                    {p.name[0]}
                  </div>
                  <div className="rank-name">
                    <strong>{p.name}</strong>
                    <small>{money(p.revenue)} net revenue</small>
                  </div>
                  <span className="rank-qty">{p.qty} sold</span>
                </div>
              ))}
            </div>
          ) : (
            <Empty
              title="Sales will build this list"
              body="Record a sale to see which products customers are choosing."
            />
          )}
        </Card>
      </div>
    </>
  );
}

function VoicePage() {
  const { data, setData, notify } = useStore();
  const navigate = useNavigate();
  type ReviewItem = LedgerItem & { productId?: string };
  type Prepared = { type: "purchase" | "sale"; items: ReviewItem[]; key: string; transcript: string };
  const [text, setText] = useState("");
  const [transcript, setTranscript] = useState("");
  const [messages, setMessages] = useState<{ who: "you" | "khaata"; text: string }[]>([]);
  const [listening, setListening] = useState(false);
  const [pending, setPending] = useState<Prepared | null>(null);
  const [busy, setBusy] = useState(false);
  const recognition = useRef<any>(null);
  const transcriptRef = useRef("");
  const Speech = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const supported = Boolean(Speech);
  const language = data.settings.language || "en-IN";
  const categoryOptions = data.settings.businessType === "clothing"
    ? ["Sarees", "Ethnic wear", "Tops & shirts", "Bottoms", "Fabrics", "Clothing · General"]
    : data.settings.businessType === "footwear"
      ? ["Shoes", "Sandals", "Slippers", "Boots", "Heels", "Footwear · General"]
      : data.settings.businessType === "kirana"
        ? ["Staples & grains", "Fresh produce", "Dairy", "Snacks", "Beverages", "Household", "Personal care", "Kirana · General"]
        : ["Groceries", "Dairy", "Clothing", "Household", "Stationery", "General"];
  const labels: Record<string, { prompt: string; button: string; recording: string; hint: string }> = {
    "en-IN": { prompt: "Say what came in or went out. I’ll write each item into your book.", button: "Ask Khaata · Start speaking", recording: "Listening… tap to finish", hint: "English · Hindi · ಕನ್ನಡ" },
    "hi-IN": { prompt: "जो सामान आया या बिका, बोलिए। मैं हर चीज़ आपकी बही में लिखूँगा।", button: "खाता से बोलें · रिकॉर्ड शुरू करें", recording: "सुन रहा है… पूरा होने पर दबाएँ", hint: "हिंदी · English · ಕನ್ನಡ" },
    "kn-IN": { prompt: "ಬಂದ ಅಥವಾ ಮಾರಿದ ವಸ್ತುಗಳನ್ನು ಹೇಳಿ. ನಾನು ನಿಮ್ಮ ಖಾತೆ ಪುಸ್ತಕದಲ್ಲಿ ಬರೆಯುತ್ತೇನೆ.", button: "ಖಾತಾ ಜೊತೆ ಮಾತಾಡಿ · ಆರಂಭಿಸಿ", recording: "ಕೇಳುತ್ತಿದೆ… ಮುಗಿದ ಮೇಲೆ ಒತ್ತಿ", hint: "ಕನ್ನಡ · हिंदी · English" },
  };
  const copy = labels[language] ?? labels["en-IN"];

  function prepareLedger(line: string) {
    const parsed = parseLedgerSpeech(line);
    if (!parsed.items.length) return false;
    const items: ReviewItem[] = parsed.items.map((item) => {
      const product = data.products.find((p) => !p.archived && p.name.toLocaleLowerCase() === item.name.toLocaleLowerCase());
      const price = item.unitPrice || (product ? (parsed.kind === "sale" ? product.price : product.cost) / 100 : 0);
      return { ...item, unitPrice: price, category: product?.category || guessCategory(item.name, data.settings.businessType), productId: product?.id };
    });
    setTranscript(line);
    setMessages((current) => [...current, { who: "you", text: line }, { who: "khaata", text: items.length + " item" + (items.length === 1 ? "" : "s") + " sorted into your Khaata book as a " + parsed.kind + ". Check the rows and prices before saving." }]);
    setPending({ type: parsed.kind, items, key: makeId(), transcript: line });
    return true;
  }

  function respond(line: string) {
    if (prepareLedger(line)) return;
    setMessages((current) => [...current, { who: "you", text: line }]);
    const result = interpret(line, data);
    setMessages((current) => [...current, { who: "khaata", text: result.message }]);
    speak(result.message, data.settings.voice, language);
    if (result.kind === "navigate") navigate(result.path);
    if (result.kind === "draft") {
      const product = data.products.find((p) => p.id === result.productId);
      setPending({ type: result.type, key: makeId(), transcript: line, items: [{ name: product?.name || "", quantity: result.qty, unitPrice: result.unitPrice / 100, category: product?.category || "General", productId: result.productId }] });
    }
  }

  function finishRecording() {
    const words = transcriptRef.current.trim();
    setTranscript(words);
    if (!words) return;
    if (!prepareLedger(words)) {
      setMessages((current) => [...current, { who: "you", text: words }, { who: "khaata", text: "I heard you, but couldn’t separate that into item rows yet. Add or edit the rows in the book below." }]);
      setPending({ type: /\b(sold|sell|sale|बेचा|ಮಾರಿದ)\b/i.test(words) ? "sale" : "purchase", items: [], key: makeId(), transcript: words });
    }
  }

  function start() {
    if (listening) { recognition.current?.stop(); return; }
    if (!Speech) { notify("Speech recognition is not supported in this browser. Choose a supported browser, or add ledger rows by typing."); return; }
    transcriptRef.current = "";
    setTranscript("");
    const rec = new Speech();
    recognition.current = rec;
    rec.lang = language;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onstart = () => setListening(true);
    rec.onresult = (event: any) => {
      const heard = Array.from(event.results as ArrayLike<any>).map((result: any) => result[0]?.transcript || "").filter(Boolean).join(" ");
      transcriptRef.current = heard;
      setTranscript(heard);
    };
    rec.onerror = () => notify("The microphone stopped. Check its permission and try again.");
    rec.onend = () => { setListening(false); recognition.current = null; finishRecording(); };
    try { rec.start(); } catch { setListening(false); notify("The microphone could not start. Please try again."); }
  }

  function submit(e: FormEvent) { e.preventDefault(); if (text.trim()) { respond(text.trim()); setText(""); } }
  function addBlankRow() {
    setPending((p) => p ? { ...p, items: [...p.items, { name: "", quantity: 1, unitPrice: 0, category: "General" }] } : { type: "purchase", items: [{ name: "", quantity: 1, unitPrice: 0, category: "General" }], key: makeId(), transcript: "" });
  }
  function updateRow(index: number, key: keyof ReviewItem, value: string) {
    setPending((p) => p ? { ...p, items: p.items.map((item, i) => i === index ? { ...item, [key]: key === "quantity" || key === "unitPrice" ? Number(value) : value, ...(key === "name" ? { category: guessCategory(value, data.settings.businessType) } : {}) } : item) } : p);
  }
  function confirm() {
    if (!pending || busy) return;
    setBusy(true);
    try {
      const products = [...data.products];
      const draft = pending.items.map((item) => {
        let product = products.find((p) => !p.archived && (p.id === item.productId || p.name.toLocaleLowerCase() === item.name.trim().toLocaleLowerCase()));
        if (!product && pending.type === "purchase") {
          const cost = rupeesToPaise(item.unitPrice || 0);
          product = { id: makeId(), name: item.name.trim(), category: item.category.trim() || guessCategory(item.name, data.settings.businessType), collection: "", description: "Added from voice ledger", size: "", colour: "", qty: 0, cost, price: cost, threshold: 3, archived: false, updatedAt: now() };
          products.push(product);
        }
        if (!product) throw new Error("“" + item.name + "” is not in your stock yet. Record its purchase first, then add the sale.");
        return { productId: product.id, qty: item.quantity, unitPrice: rupeesToPaise(item.unitPrice) };
      });
      if (!draft.length) throw new Error("Add at least one item to your book.");
      if (pending.items.some((item) => !item.name.trim())) throw new Error("Enter a name for every item.");
      const withProducts = { ...data, products };
      const next = commitTransaction(withProducts, pending.type, draft, pending.key);
      if (next === withProducts) throw new Error("This entry was already saved.");
      next.transactions[0].note = pending.transcript || "Voice ledger entry";
      setData(next);
      const saved = draft.length + " item" + (draft.length === 1 ? "" : "s") + " saved in your " + (pending.type === "sale" ? "sales" : "purchases") + " book.";
      setMessages((current) => [...current, { who: "khaata", text: saved }]);
      speak(saved, data.settings.voice, language);
      setPending(null);
      notify(saved);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save this book entry.";
      setMessages((current) => [...current, { who: "khaata", text: message }]);
    } finally { setBusy(false); }
  }

  return <>
    <PageHead eyebrow="YOUR VOICE LEDGER" title="Ask Khaata" sub="Say every item in one go. Khaata sorts the list, and you check the book before it is saved." />
    <section className="ask-hero">
      <div className="ask-hero-copy">
        <span className="ask-kicker"><BookOpen size={16} /> YOUR DIGITAL BAHI</span>
        <h2>Talk it out.<br /><em>Khaata writes it down.</em></h2>
        <p>{copy.prompt}</p>
        <div className="ask-hero-controls">
          <button className={"ask-record" + (listening ? " is-listening" : "")} onClick={start} aria-pressed={listening}>
            {listening ? <AudioLines size={24} /> : <Mic size={24} />}
            <span>{listening ? copy.recording : copy.button}</span>
          </button>
          <label className="voice-language">Language
            <select value={language} onChange={(e) => setData((s) => ({ ...s, settings: { ...s.settings, language: e.target.value } }))}>
              <option value="en-IN">English</option><option value="hi-IN">हिन्दी · Hindi</option><option value="kn-IN">ಕನ್ನಡ · Kannada</option>
            </select>
          </label>
        </div>
        <small className="ask-language-hint">{supported ? "Speak in " + copy.hint + ". Tap the button again when you are finished." : "Microphone support depends on your browser; you can still type each entry below."}</small>
      </div>
      <div className="book-illustration" aria-hidden="true">
        <svg viewBox="0 0 360 240">
          <path d="M23 205h314" stroke="#800020" strokeWidth="3" strokeLinecap="round" />
          <path d="M54 89h250v101H54z" fill="#C96B45" />
          <path d="M45 89 180 35l135 54z" fill="#800020" />
          <path d="M64 96h230" stroke="#F4C430" strokeWidth="6" />
          <rect x="89" y="110" width="182" height="34" rx="8" fill="#FBF7E8" />
          <text x="180" y="134" textAnchor="middle" fill="#800020" fontSize="22" fontWeight="800">खाata</text>
          <path d="M112 149v41m66-41v41m68-41v41" stroke="#F4C430" strokeWidth="6" />
          <path d="M70 190h220" stroke="#245C3A" strokeWidth="6" strokeLinecap="round" />
          <path d="M101 185c-1-26 25-38 55-28l24 10v67l-25-12c-21-9-49-6-54 7z" fill="#fffdf3" stroke="#800020" strokeWidth="3" />
          <path d="M259 185c1-26-25-38-55-28l-24 10v67l25-12c21-9 49-6 54 7z" fill="#fffdf3" stroke="#800020" strokeWidth="3" />
          <path d="M180 168v67m-64-28 36 8m72-8-36 8" stroke="#C96B45" strokeWidth="2" />
          <circle cx="37" cy="48" r="14" fill="#F4C430"/><path d="M320 38l7 14 15 2-11 10 3 15-14-8-13 8 2-15-11-10 15-2z" fill="#F7931E" />
        </svg>
        <span>खाता · the shopkeeper’s book</span>
      </div>
    </section>

    <div className="voice-layout voice-layout-new">
      <Card className="conversation-card">
        <div className="conversation-top"><div className="assistant-avatar"><Sparkles size={19} /></div><div><strong>Khaata assistant</strong><span><i /> {listening ? "Listening to your full list" : "Your entries are reviewed before saving"}</span></div><span className="local-tag">YOUR OWN RECORDS</span></div>
        {transcript && <div className="heard-words"><strong>Words heard</strong><p>{transcript}</p></div>}
        <div className="message-list">
          {!messages.length && <div className="empty-ledger-note"><BookOpen size={26} /><strong>Your book starts with you</strong><span>No sample shop or example transactions are loaded. Add your first items by speaking or typing.</span></div>}
          {messages.map((m, i) => <div key={i} className={"message " + m.who}><div className="message-avatar">{m.who === "you" ? "YOU" : <Sparkles size={14} />}</div><div className="message-bubble">{m.text}</div></div>)}
          {pending && <section className="ledger-review">
            <header><div><span className="eyebrow">CHECK BEFORE SAVING</span><h3>Your {pending.type === "sale" ? "Sales" : "Purchases"} book</h3></div><label>Entry type<select value={pending.type} onChange={(e) => setPending((p) => p ? { ...p, type: e.target.value as "sale" | "purchase" } : p)}><option value="purchase">Stock in · Purchase</option><option value="sale">Stock out · Sale</option></select></label></header>
            <div className="ledger-paper"><div className="ledger-columns"><span>ITEM / वस्तु</span><span>CATEGORY</span><span>QTY</span><span>₹ EACH</span><span>AMOUNT</span></div>
              {pending.items.map((item, index) => <div className="ledger-row" key={index}>
                <input aria-label={"Item " + (index + 1)} value={item.name} placeholder="Item name" onChange={(e) => updateRow(index, "name", e.target.value)} />
                <input aria-label={"Category " + (index + 1)} value={item.category} list="khaata-categories" onChange={(e) => updateRow(index, "category", e.target.value)} />
                <input aria-label={"Quantity " + (index + 1)} type="number" min="1" step="1" value={item.quantity} onChange={(e) => updateRow(index, "quantity", e.target.value)} />
                <input aria-label={"Unit price " + (index + 1)} type="number" min="0" step="0.01" value={item.unitPrice} onChange={(e) => updateRow(index, "unitPrice", e.target.value)} />
                <strong>{money(rupeesToPaise(item.quantity * item.unitPrice))}</strong>
              </div>)}
              <datalist id="khaata-categories">{categoryOptions.map((category) => <option key={category} value={category} />)}</datalist>
              {!pending.items.length && <p className="ledger-empty-row">I kept your spoken words. Add rows here or type each item to make a book entry.</p>}
              <button className="ledger-add-row" onClick={addBlankRow}><Plus size={16} /> Add another item</button>
              <div className="ledger-total"><span>BOOK TOTAL · {pending.items.length} ITEMS</span><strong>{money(rupeesToPaise(pending.items.reduce((n, item) => n + item.quantity * item.unitPrice, 0)))}</strong></div>
            </div>
            <div className="ledger-actions"><button className="button secondary" onClick={() => setPending(null)}>Discard</button><button className="button primary" onClick={confirm} disabled={busy || !pending.items.length}><Check size={17} />{busy ? "Saving…" : "Write in my Khaata"}</button></div>
          </section>}
        </div>
        <form className="chat-compose" onSubmit={submit}><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Or type: bought 2 rice at 50 each, 3 oil at 120 each" aria-label="Type a shop ledger entry" /><button type="button" className="compose-voice" onClick={start} aria-label="Start voice entry"><Mic size={21} /></button><button className="send-button" aria-label="Add typed entry" disabled={!text.trim()}><ArrowRight size={20} /></button></form>
        <p className="voice-caption">Your speech is transcribed by the browser and kept in your Khaata records only when you choose to save it.</p>
      </Card>
      <Card className="suggestions-card"><div className="suggestion-spark"><BookOpen size={19} /></div><h2>Write it like your bahi</h2><p>Say the type of entry, then as many item names, quantities and prices as you need. You can edit the categorized rows first.</p>
        {["Bought 2 rice at ₹50 each, 3 oil at ₹120 each", "Sold 2 soap at ₹35 each and 1 milk at ₹30", "खरीदा 2 rice at 50 each", "2 ಅಕ್ಕಿ at 50 each"].map((example) => <button key={example} className="suggestion" onClick={() => { setText(example); }}><span>{example}</span><ArrowRight size={15} /></button>)}
        <button className="new-book-button" onClick={() => { setPending({ type: "purchase", items: [], key: makeId(), transcript: "" }); }}><Plus size={18} /> Start a book entry</button>
        <div className="voice-privacy"><Volume2 size={16} /><span>Speak in English, Hindi or Kannada. Each line is grouped by category and saved only after you confirm.</span></div>
      </Card>
    </div>
  </>;
}
function Settings({ onClear, storageMode, onSignOut }: { onClear: () => void; storageMode: "local" | "cloud"; onSignOut?: () => void }) {
  const { data, setData, notify } = useStore();
  const [name, setName] = useState(data.settings.storeName),
    [language, setLanguage] = useState(data.settings.language),
    [businessType, setBusinessType] = useState<BusinessType>(data.settings.businessType || "general");
  function save(e: FormEvent) {
    e.preventDefault();
    setData((s) => ({
      ...s,
      settings: {
        ...s.settings,
        storeName: name.trim() || "My shop",
        language,
        businessType,
      },
    }));
    notify(storageMode === "cloud" ? "Settings saved to your shop account." : "Settings saved on this device.");
  }
  return (
    <>
      <PageHead
        eyebrow="MAKE KHAATA YOURS"
        title="Settings"
        sub="A few details to make your workspace feel like yours."
      />
      <Card className="settings-card">
        <form className="form-body" onSubmit={save}>
          <div className="settings-section">
            <h2>Your shop</h2>
            <p>{storageMode === "cloud" ? "These details are shared with members of your shop." : "These details stay in this browser workspace."}</p>
            <label>
              Shop name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={80}
              />
            </label>
            <label>
              Currency
              <select value="INR" disabled>
                <option value="INR">Indian Rupee (₹)</option>
              </select>
              <small className="field-help">
                INR is the currency for this initial setup.
              </small>
            </label>
            <label>
              Shop type
              <select value={businessType} onChange={(e) => setBusinessType(e.target.value as BusinessType)}>
                <option value="kirana">Kirana / grocery</option>
                <option value="clothing">Clothing & textiles</option>
                <option value="footwear">Footwear</option>
                <option value="general">Other retail shop</option>
              </select>
              <small className="field-help">This adjusts Khaata’s voice category suggestions.</small>
            </label>
          </div>
          <div className="settings-section">
            <h2>Voice & language</h2>
            <p>Choose the browser speech-recognition language.</p>
            <label>
              Recognition language
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                <option value="en-IN">English (India)</option>
                <option value="hi-IN">
                  Hindi (India) — browser support may vary
                </option>
                <option value="kn-IN">
                  Kannada (India) — browser support may vary
                </option>
              </select>
                <small className="field-help">
                Recognition quality depends on your browser and device. English, Hindi and Kannada are available for voice entries.
              </small>
            </label>
            <div className="toggle-row">
              <span>
                <strong>Spoken replies</strong>
                <small>
                  Read answers aloud when supported by this browser.
                </small>
              </span>
              <input
                type="checkbox"
                checked={data.settings.voice}
                onChange={(e) =>
                  setData((s) => ({
                    ...s,
                    settings: { ...s.settings, voice: e.target.checked },
                  }))
                }
              />
            </div>
          </div>
          <div className="settings-actions">
            <Button icon={<Check size={16} />}>Save settings</Button>
            <Button kind="quiet" onClick={onClear}>
              {storageMode === "cloud" ? "Clear shop records" : "Clear local records"}
            </Button>
            {onSignOut && <Button kind="secondary" icon={<LogOut size={16} />} onClick={onSignOut}>Sign out</Button>}
          </div>
        </form>
      </Card>
      <Card className="connection-card">
        <div className="connection-mark">
          <Activity size={19} />
        </div>
        <div>
          <strong>{storageMode === "cloud" ? "Supabase cloud mode" : "Local demo mode"}</strong>
          <p>{storageMode === "cloud" ? "You are signed in. Shop records sync to your Supabase project and are restricted to store members." : "Records save in this browser on this device. Add Supabase settings to enable sign-in and cloud sync."}</p>
        </div>
        <span className="mode-label">{storageMode === "cloud" ? "CLOUD SYNC" : "LOCAL ONLY"}</span>
      </Card>
    </>
  );
}
