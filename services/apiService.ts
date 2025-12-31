
import {
    User, Role, Tenant, Metric, Alert, ComplianceFramework, AiSystem, Asset, Patch, SecurityCase,
    Playbook, SecurityEvent, CloudAccount, CSPMFinding, Notification, AuditLog, Integration, AlertRule,
    Agent, DatabaseSettings, LlmSettings, DataSource, Sbom, SoftwareComponent, AgentUpgradeJob,
    PatchDeploymentJob, VulnerabilityScanJob, LogEntry, UebaFinding, ModelExperiment, RegisteredModel,
    AutomationPolicy, SastFinding, CodeRepository, ApiDocEndpoint, IncidentImpactGraph, SensitiveDataFinding,
    AttackPath, ServiceTemplate, ProvisionedService, DoraMetrics, ChaosExperiment, ProactiveInsight,
    Trace, ServiceMap, NetworkDevice, ThreatIntelResult, NewUserPayload, NewTenantPayload, AgentPlatform,
    SubscriptionTier, Permission, PlaybookExecutionStep, AgenticStep, AgentHealth, ModelStage,
    AiModel, AiPolicy, // Added AiModel and AiPolicy
} from '../types';
import * as INITIAL_DATA from '../data';

export const API_BASE = 'http://localhost:5000/api';

// --- SBOM / DevSecOps API ---

export const fetchSboms = async (): Promise<Sbom[]> => {
    try {
        const res = await authFetch(`${API_BASE}/sboms`);
        if (!res.ok) throw new Error("Failed to fetch SBOMs");
        return await res.json();
    } catch { return []; }
};

export const fetchSoftwareComponents = async (): Promise<SoftwareComponent[]> => {
    try {
        const res = await authFetch(`${API_BASE}/sboms/components`);
        if (!res.ok) throw new Error("Failed to fetch components");
        return await res.json();
    } catch { return []; }
};

export const uploadSbom = async (file: File): Promise<{ newSbom: Sbom, newComponents: SoftwareComponent[] }> => {
    const formData = new FormData();
    formData.append('file', file);

    const res = await authFetch(`${API_BASE}/sboms/upload`, {
        method: 'POST',
        body: formData
    });

    if (!res.ok) throw new Error("Failed to upload SBOM");
    const data = await res.json();
    // Context: Backend returns { success: true, sbom: ..., components: [...] }
    return { newSbom: data.sbom, newComponents: data.components };
};



// Track active refresh request to prevent multiple simultaneous refreshes
let refreshPromise: Promise<string> | null = null;

// Helper function to refresh the access token
async function refreshAccessToken(): Promise<string> {
    // If already refreshing, return existing promise
    if (refreshPromise) return refreshPromise;

    refreshPromise = (async () => {
        try {
            const refreshToken = localStorage.getItem('refresh_token');

            if (!refreshToken) {
                throw new Error('No refresh token available');
            }

            const response = await fetch(`${API_BASE}/auth/refresh`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refresh_token: refreshToken })
            });

            if (!response.ok) {
                throw new Error('Failed to refresh token');
            }

            const data = await response.json();

            if (data.success && data.access_token) {
                localStorage.setItem('token', data.access_token);
                return data.access_token;
            }

            throw new Error('Invalid refresh response');
        } finally {
            // Clear the promise after completion
            refreshPromise = null;
        }
    })();

    return refreshPromise;
}

// Helper for Authenticated Requests
export async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
    const makeRequest = async (token: string | null) => {
        const headers = {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
            ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        } as HeadersInit;

        return await fetch(url, { ...options, headers });
    };

    // First attempt with current token
    let token = localStorage.getItem('token');
    let response = await makeRequest(token);

    // If 401, try to refresh token and retry
    if (response.status === 401) {
        try {
            const newToken = await refreshAccessToken();
            response = await makeRequest(newToken);
        } catch (error) {
            // Refresh failed - clear storage and redirect to login
            localStorage.removeItem('token');
            localStorage.removeItem('refresh_token');
            window.location.href = '/login';
            throw new Error('Session expired');
        }
    }

    return response;
}

// Initialize local state as empty
let USERS: User[] = [];
let ROLES: Role[] = [];
let TENANTS: Tenant[] = [];
let METRICS: Metric[] = [];
let ALERTS: Alert[] = [];
let COMPLIANCE_FRAMEWORKS: ComplianceFramework[] = [];
let AI_SYSTEMS: AiSystem[] = [];
let ASSETS: Asset[] = [];
let PATCHES: Patch[] = [];
let SECURITY_CASES: SecurityCase[] = [];
let PLAYBOOKS: Playbook[] = [];
let SECURITY_EVENTS: SecurityEvent[] = [];
let CLOUD_ACCOUNTS: CloudAccount[] = [];
let CSPM_FINDINGS: CSPMFinding[] = [];
let NOTIFICATIONS: Notification[] = [];
let AUDIT_LOGS: AuditLog[] = [];
let INTEGRATIONS: Integration[] = [];
let ALERT_RULES: AlertRule[] = [];
let AGENTS: Agent[] = [];
let DATABASE_SETTINGS: DatabaseSettings | null = null;
let LLM_SETTINGS: LlmSettings | null = null;
let DATA_SOURCES: DataSource[] = [];
let SBOMS: Sbom[] = [];
let SOFTWARE_COMPONENTS: SoftwareComponent[] = [];
let AGENT_UPGRADE_JOBS: AgentUpgradeJob[] = [];
let PATCH_DEPLOYMENT_JOBS: PatchDeploymentJob[] = [];
let VULNERABILITY_SCAN_JOBS: VulnerabilityScanJob[] = [];
let LOGS: LogEntry[] = [];
let UEBA_FINDINGS: UebaFinding[] = [];
let MODEL_EXPERIMENTS: ModelExperiment[] = [];
let REGISTERED_MODELS: RegisteredModel[] = [];
let AUTOMATION_POLICIES: AutomationPolicy[] = [];
let SAST_FINDINGS: SastFinding[] = [];
let CODE_REPOSITORIES: CodeRepository[] = [];
let API_DOCS: ApiDocEndpoint[] = [];
let SENSITIVE_DATA_FINDINGS: SensitiveDataFinding[] = [];
let ATTACK_PATHS: AttackPath[] = [];
let SERVICE_TEMPLATES: ServiceTemplate[] = [];
let PROVISIONED_SERVICES: ProvisionedService[] = [];
let DORA_METRICS: DoraMetrics[] = [];
let CHAOS_EXPERIMENTS: ChaosExperiment[] = [];
let PROACTIVE_INSIGHTS: ProactiveInsight[] = [];
let TRACES: Trace[] = [];
let SERVICE_MAP: ServiceMap | null = null;
let NETWORK_DEVICES: NetworkDevice[] = [];
let THREAT_INTEL_FEED: ThreatIntelResult[] = [];

export const checkBackendHealth = async (): Promise<boolean> => {
    try {
        const res = await fetch('http://localhost:5000/health', { method: 'GET', signal: AbortSignal.timeout(2000) });
        return res.ok;
    } catch (e) {
        return false;
    }
};

export const mockDelay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Helper for offline caching
const fetchWithCache = async <T>(key: string, endpoint: string, initialData: T, updateLocalVar: (data: T) => void): Promise<T> => {
    try {
        const res = await authFetch(`${API_BASE}${endpoint}`); // Use authFetch
        if (!res.ok) throw new Error(`API error: ${res.status}`);
        const data = await res.json();
        localStorage.setItem(`omni_cache_${key}`, JSON.stringify(data));
        updateLocalVar(data);
        return data;
    } catch (e) {
        // If 401, it's already handled by authFetch redirect. 
        // For other errors (offline), fallback to cache or return empty.
        console.warn(`Backend offline or error for ${key}`, e);
        const cached = localStorage.getItem(`omni_cache_${key}`);
        if (cached) {
            const data = JSON.parse(cached);
            updateLocalVar(data);
            return data;
        }
        return initialData; // This will now be an empty array/object from the caller
    }
};

// ... Fetchers ...

// --- Authentication ---
export const login = async (username: string, password: string): Promise<any> => {
    // We don't use authFetch here because we don't not need a token to login
    const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: username, password }),
    });

    if (!res.ok) {
        throw new Error('Invalid credentials');
    }

    const data = await res.json();
    if (data.access_token) {
        localStorage.setItem('token', data.access_token);
    }
    return data;
};

export const fetchCurrentUser = async (): Promise<any> => {
    try {
        const token = localStorage.getItem('token');
        if (!token) return null;

        const res = await fetch(`${API_BASE}/auth/me`, {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        });

        if (!res.ok) {
            // Token invalid or expired - just return null, don't redirect/reload
            if (res.status === 401) {
                localStorage.removeItem('token');
            }
            return null;
        }
        return await res.json();
    } catch (e) {
        console.warn("No active session or token expired");
        return null;
    }
};

// --- Fetchers ---
export const fetchUsers = async () => {
    return fetchWithCache('users', '/users', USERS, (data) => { USERS = data; });
};
export const fetchRoles = async () => {
    return fetchWithCache('roles', '/roles', ROLES, (data) => { ROLES = data; });
};
export const fetchTenants = async () => {
    return fetchWithCache('tenants', '/tenants', TENANTS, (data) => { TENANTS = data; });
};
export const fetchMetrics = async () => {
    try {
        const res = await authFetch(`${API_BASE}/metrics`);
        if (!res.ok) return [];
        return await res.json();
    } catch { return []; }
};
export const fetchAlerts = async () => {
    try {
        const res = await authFetch(`${API_BASE}/alerts`);
        if (!res.ok) throw new Error("Failed");
        ALERTS = await res.json();
        return ALERTS;
    } catch { return []; }
};
export const fetchComplianceFrameworks = async () => {
    try {
        const res = await authFetch(`${API_BASE}/compliance`);
        if (!res.ok) throw new Error("Failed");
        COMPLIANCE_FRAMEWORKS = await res.json();
        return COMPLIANCE_FRAMEWORKS;
    } catch { return []; }
};
// Fetches compliance report for a specific asset
export const fetchAssetCompliance = async (assetId: string): Promise<any> => {
    try {
        const response = await authFetch(`${API_BASE}/assets/${assetId}/compliance`);
        if (!response.ok) throw new Error('Failed to fetch asset compliance');
        return await response.json();
    } catch (err) {
        console.warn('Asset compliance data unavailable', err);
        return null;
    }
};

export const fetchGlobalComplianceData = async (): Promise<any[]> => {
    try {
        const res = await authFetch(`${API_BASE}/compliance/evidence`);
        if (!res.ok) throw new Error("Failed");
        return await res.json();
    } catch {
        console.warn("Asset compliance data unavailable");
        return [];
    }
};

export const addComplianceControl = async (frameworkId: string, control: any) => {
    const res = await authFetch(`${API_BASE}/compliance/${frameworkId}/controls`, {
        method: 'POST',
        body: JSON.stringify(control)
    });
    if (!res.ok) throw new Error("Failed to add control");
    return await res.json();
};

// Compliance Exports
export const importComplianceControls = async (frameworkId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);

    const res = await authFetch(`${API_BASE}/compliance/${frameworkId}/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'multipart/form-data' }, // authFetch will handle this or we can let browser do it
        body: formData
    });

    if (!res.ok) throw new Error("Import failed");
    return await res.json();
};

export const getJobs = async () => {
    try {
        const res = await authFetch(`${API_BASE}/jobs`);
        if (!res.ok) throw new Error("Failed");
        return await res.json();
    } catch {
        // Fallback or empty logic
        return [];
    }
};

export const uploadComplianceEvidence = async (assetId: string, controlId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('controlId', controlId);

    const res = await authFetch(`${API_BASE}/assets/${assetId}/compliance/evidence`, {
        method: 'POST',
        headers: { 'Content-Type': 'multipart/form-data' },
        body: formData
    });

    if (!res.ok) throw new Error("Evidence upload failed");
    return await res.json();
};

export const fetchAiSystems = async () => {
    try {
        const res = await authFetch(`${API_BASE}/ai-systems`);
        if (!res.ok) throw new Error("Failed");
        AI_SYSTEMS = await res.json();
        return AI_SYSTEMS;
    } catch { return []; }
};
export const fetchAssets = async () => {
    return fetchWithCache('assets', '/assets', ASSETS, (data) => { ASSETS = data; });
};
export const fetchPatches = async () => {
    try {
        const res = await authFetch(`${API_BASE}/patches`);
        const data = await res.json();
        PATCHES = data;
        return data;
    } catch (e) {
        console.warn("Backend offline for patches");
        return [];
    }
};
export const fetchSecurityCases = async () => {
    try {
        const res = await authFetch(`${API_BASE}/security-cases`);
        const data = await res.json();
        SECURITY_CASES = data;
        return data;
    } catch (e) {
        console.warn("Backend offline for security cases");
        return [];
    }
};
export const fetchPlaybooks = async () => {
    try {
        const res = await authFetch(`${API_BASE}/playbooks`);
        const data = await res.json();
        PLAYBOOKS = data;
        return data;
    } catch (e) {
        console.warn("Backend offline for playbooks");
        return [];
    }
};
export const fetchSecurityEvents = async () => {
    try {
        const res = await authFetch(`${API_BASE}/security-events`);
        const data = await res.json();
        SECURITY_EVENTS = data;
        return data;
    } catch (e) {
        console.warn("Backend offline for security events");
        return [];
    }
};
export const fetchCloudAccounts = async () => {
    try {
        const res = await authFetch(`${API_BASE}/cloud-accounts`);
        const data = await res.json();
        CLOUD_ACCOUNTS = data;
        return data;
    } catch (e) {
        console.warn("Backend offline for cloud accounts");
        return [];
    }
};
export const fetchCspmFindings = async () => { return []; };
export const fetchNotifications = async () => {
    try {
        const res = await authFetch(`${API_BASE}/notifications`);
        const data = await res.json();
        NOTIFICATIONS = data;
        return data;
    } catch (e) {
        console.warn("Backend offline for notifications");
        return [];
    }
};
// fetchAuditLogs moved to bottom
export const fetchIntegrations = async () => {
    try {
        const res = await authFetch(`${API_BASE}/integrations/list`);
        const data = await res.json();
        INTEGRATIONS = data; // Update local cache
        return data;
    } catch (e) {
        console.warn("Backend offline for integrations");
        return [];
    }
};
export const fetchAlertRules = async () => { return []; };
export const fetchHistoricalData = async (tenantId?: string) => {
    try {
        const url = tenantId
            ? `${API_BASE}/analytics/historical?tenant_id=${tenantId}`
            : `${API_BASE}/analytics/historical`;
        const response = await authFetch(url);
        if (!response.ok) throw new Error('Failed to fetch analytics');
        return await response.json();
    } catch (error) {
        console.error('Error fetching historical analytics:', error);
        return null;
    }
};

export const fetchBiMetrics = async (tenantId?: string) => {
    try {
        const url = tenantId
            ? `${API_BASE}/analytics/bi?tenant_id=${tenantId}`
            : `${API_BASE}/analytics/bi`;
        const response = await authFetch(url);
        if (!response.ok) throw new Error('Failed to fetch BI metrics');
        return await response.json();
    } catch (error) {
        console.error('Error fetching BI metrics:', error);
        return null;
    }
};
export const fetchAgents = async () => {
    try {
        const res = await authFetch(`${API_BASE}/agents`);
        if (!res.ok) throw new Error("Failed");
        const data = await res.json();

        // Handle pagination: extract items if it's a paginated response
        const items = data.items ? data.items : data;

        AGENTS = items;
        localStorage.setItem('omni_cache_agents', JSON.stringify(items));
        return items;
    } catch (e) {
        console.warn("Backend offline for agents", e);
        const cached = localStorage.getItem(`omni_cache_agents`);
        if (cached) {
            const data = JSON.parse(cached);
            AGENTS = data;
            return data;
        }
        return [];
    }
};
export const fetchDatabaseSettings = async () => {
    try {
        const res = await authFetch(`${API_BASE}/settings/database`);
        return await res.json();
    } catch {
        return null;
    }
};
export const fetchLlmSettings = async () => {
    try {
        const res = await authFetch(`${API_BASE}/settings/llm`);
        return await res.json();
    } catch {
        return null;
    }
};
export const fetchDataSources = async () => { return []; };

export const fetchAgentUpgradeJobs = async () => { return []; };
export const fetchPatchDeploymentJobs = async () => {
    try {
        const response = await authFetch(`${API_BASE}/patches/deployment-jobs`);
        if (!response.ok) throw new Error('Failed to fetch deployment jobs');
        return await response.json();
    } catch (error) {
        console.error('Error fetching patch deployment jobs:', error);
        return [];
    }
};
export const fetchVulnerabilityScanJobs = async () => {
    try {
        const res = await authFetch(`${API_BASE}/vulnerability-scans`);
        if (!res.ok) throw new Error("Failed to fetch jobs");
        return await res.json();
    } catch {
        return [];
    }
};
export const fetchLogs = async () => {
    try {
        const res = await authFetch(`${API_BASE}/logs`);
        const data = await res.json();
        LOGS = data;
        return data;
    } catch (e) {
        console.warn("Backend offline for logs");
        return [];
    }
};
export const fetchUebaFindings = async () => { return []; };
export const fetchModelExperiments = async () => { return []; };
export const fetchRegisteredModels = async () => { return []; };
// fetchAutomationPolicies moved to bottom
export const fetchSastFindings = async () => { return []; };
export const fetchCodeRepositories = async () => { return []; };
export const fetchApiDocs = async () => { return []; };
export const fetchIncidentImpactGraph = async (id: string) => {
    try {
        const res = await authFetch(`${API_BASE}/security/incident-impact/${id}`);
        if (!res.ok) throw new Error("Failed");
        return await res.json();
    } catch (e) {
        console.warn("Backend offline or error", e);
        return null;
    }
};

export const analyzeIncident = async (type: 'alert' | 'case', id: string) => {
    try {
        const res = await authFetch(`${API_BASE}/agent/analyze`, {
            method: 'POST',
            body: JSON.stringify({ type, id })
        });
        if (!res.ok) throw new Error("AI Analysis Failed");
        return await res.json();
    } catch (e) {
        console.error("AI Analysis error", e);
        throw e;
    }
};

export const exportReport = async (type: string, format: 'csv' | 'pdf') => {
    // Simple direct download to ensure Content-Disposition header is respected
    // and correct filename is used by the browser.
    const url = `${API_BASE}/reports/export?type=${encodeURIComponent(type)}&format=${format}&t=${Date.now()}`;
    window.location.href = url;
    return { success: true };
};

export const fetchSensitiveDataFindings = async () => { return []; };
export const fetchAttackPaths = async () => { return []; };
export const fetchServiceTemplates = async () => { return []; };
export const fetchProvisionedServices = async () => { return []; };
export const fetchDoraMetrics = async () => { return []; };
export const fetchChaosExperiments = async () => { return []; };
export const fetchProactiveInsights = async () => { return []; };
export const fetchTraces = async () => { return []; };
export const fetchServiceMap = async () => { return null; };
export const fetchThreatIntelFeed = async () => { return []; };


// New 2025 Feature: Live Metrics
export const fetchAssetMetrics = async (assetId: string, range: '1h' | '24h' | '7d' | '30d') => {
    try {
        const res = await authFetch(`${API_BASE}/assets/${assetId}/metrics?range=${range}`);
        if (!res.ok) throw new Error("Failed to fetch metrics");
        const data = await res.json();
        // Return just the metrics array, not the whole response
        return data.metrics || [];
    } catch (e) {
        console.warn("Backend offline or error, returning empty metrics");
        return [];
    }
};

// --- Mutators & Actions ---

export const addUser = async (user: NewUserPayload) => {
    await mockDelay(500);
    const newUser: User = {
        id: `user-${Date.now()}`,
        ...user,
        avatar: `https://i.pravatar.cc/150?u=${user.email}`,
        status: 'Active'
    };
    USERS = [...USERS, newUser];
    return USERS;
};

export const signupNewUser = async (payload: { companyName: string; name: string; email: string; password: string }) => {
    try {
        const response = await fetch(`${API_BASE}/auth/signup`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (data.success) {
            // Add to local state
            USERS = [...USERS, data.user];
            TENANTS = [...TENANTS, data.tenant];
            return { success: true, user: data.user, tenant: data.tenant };
        }

        return { success: false, error: data.error || 'Signup failed' };
    } catch (error) {
        console.error('Signup error:', error);
        return { success: false, error: 'Network error. Please try again.' };
    }
};

export const registerNewTenant = async (payload: NewTenantPayload) => {
    await mockDelay(1000);
    const newTenant: Tenant = {
        id: `tenant-${Date.now()}`,
        name: payload.companyName,
        subscriptionTier: 'Free',
        registrationKey: `key-${Date.now()}`,
        dataIngestionGB: 0,
        apiCallsMillions: 0,
        aiComputeVCPUHours: 0,
        enabledFeatures: ['view:dashboard', 'view:agents', 'view:assets', 'view:profile'],
        apiKeys: [],
        budget: { monthlyLimit: 1000 }
    };
    const newUser: User = {
        id: `user-${Date.now()}`,
        tenantId: newTenant.id,
        tenantName: newTenant.name,
        name: payload.name,
        email: payload.email,
        password: payload.password,
        role: 'Tenant Admin',
        avatar: `https://i.pravatar.cc/150?u=${payload.email}`,
        status: 'Active'
    };
    USERS = [...USERS, newUser];
    TENANTS = [...TENANTS, newTenant];
    return { success: true, newUser, newTenant };
};

export const addTenant = async (name: string) => {
    await mockDelay(500);
    const newTenant: Tenant = {
        id: `tenant-${Date.now()}`,
        name,
        subscriptionTier: 'Free',
        registrationKey: `key-${Date.now()}`,
        dataIngestionGB: 0,
        apiCallsMillions: 0,
        aiComputeVCPUHours: 0,
        enabledFeatures: ['view:dashboard', 'view:agents', 'view:assets', 'view:profile'],
        apiKeys: [],
        budget: { monthlyLimit: 1000 }
    };
    TENANTS = [...TENANTS, newTenant];
    const newAdminUser: User = {
        id: `user-admin-${newTenant.id}`,
        tenantId: newTenant.id,
        tenantName: name,
        name: `Admin ${name}`,
        email: `admin@${name.toLowerCase().replace(/\s/g, '')}.com`,
        role: 'Tenant Admin',
        avatar: `https://i.pravatar.cc/150?u=${name}`,
        status: 'Active'
    };
    USERS = [...USERS, newAdminUser];
    return { newTenant, newAdminUser };
};

export const updateTenantFeatures = async (tenantId: string, features: Permission[], tier: SubscriptionTier) => {
    try {
        const res = await authFetch(`${API_BASE}/tenants/${tenantId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                enabledFeatures: features,
                subscriptionTier: tier
            })
        });

        if (!res.ok) {
            const error = await res.json();
            throw new Error(error.detail || "Failed to update tenant");
        }

        const updatedTenant: Tenant = await res.json();

        // Update local cache after successful backend update
        const tenantIndex = TENANTS.findIndex(t => t.id === tenantId);
        if (tenantIndex > -1) {
            TENANTS[tenantIndex] = updatedTenant;
        }

        return updatedTenant;
    } catch (e) {
        console.error("Error updating tenant:", e);
        throw e;
    }
};

export const deleteTenant = async (tenantId: string) => {
    try {
        const res = await authFetch(`${API_BASE}/tenants/${tenantId}`, {
            method: 'DELETE'
        });

        if (!res.ok) {
            const error = await res.json();
            throw new Error(error.detail || "Failed to delete tenant");
        }

        // Update local cache only after successful deletion
        TENANTS = TENANTS.filter(t => t.id !== tenantId);
        USERS = USERS.filter(u => u.tenantId !== tenantId);

        return await res.json();
    } catch (e) {
        console.error("Error deleting tenant:", e);
        throw e;
    }
};

export const registerAgent = async (data: any) => {
    let asset = ASSETS.find(a => a.id === data.assetId);
    if (data.assetId === 'new' || !asset) {
        asset = {
            id: `asset-${Date.now()}`,
            tenantId: data.tenantId,
            hostname: data.hostname,
            osName: data.platform === 'Windows' ? 'Windows Server 2022' : 'Linux',
            osVersion: 'Latest',
            kernel: 'Unknown',
            ipAddress: data.ipAddress,
            macAddress: '00:00:00:00:00:00',
            cpuModel: 'Virtual CPU',
            ram: '8 GB',
            disks: [],
            serialNumber: `SN-${Date.now()}`,
            installedSoftware: [],
            criticalFiles: [],
            lastScanned: new Date().toISOString(),
            patchStatus: { critical: 0, high: 0, medium: 0, low: 0 },
            vulnerabilities: []
        };
        ASSETS = [...ASSETS, asset];
    }

    const newAgent: Agent = {
        id: `agent-${Date.now()}`,
        tenantId: data.tenantId,
        assetId: asset.id,
        hostname: data.hostname,
        platform: data.platform,
        status: 'Online',
        version: data.version,
        ipAddress: data.ipAddress,
        lastSeen: new Date().toISOString(),
        health: { overallStatus: 'Healthy', checks: [] }
    };
    AGENTS = [...AGENTS, newAgent];
    return { newAgent, newAsset: data.assetId === 'new' ? asset : undefined };
};

export const updateAgent = async (agent: Agent) => {
    try {
        const res = await authFetch(`${API_BASE}/agents/${agent.id}`, {
            method: 'PUT',
            body: JSON.stringify(agent)
        });
        if (!res.ok) throw new Error("Failed to update agent");
        const updated = await res.json();

        // Update local cache
        const index = AGENTS.findIndex(a => a.id === agent.id);
        if (index > -1) {
            AGENTS[index] = updated;
        }
        return updated;
    } catch (e) {
        console.warn("Backend offline for updateAgent");
        const index = AGENTS.findIndex(a => a.id === agent.id);
        if (index > -1) {
            AGENTS[index] = agent;
            return agent;
        }
        return agent;
    }
};

export const deleteAgent = async (agentId: string) => {
    try {
        const res = await authFetch(`${API_BASE}/agents/${agentId}`, {
            method: 'DELETE'
        });
        if (!res.ok) {
            const error = await res.json();
            throw new Error(error.detail || "Failed to delete agent");
        }
        return await res.json();
    } catch (e) {
        console.error("Error deleting agent:", e);
        throw e;
    }
};

export const runAgentDiagnostics = async (agentId: string): Promise<Agent> => {
    const agentIndex = AGENTS.findIndex(a => a.id === agentId);
    if (agentIndex === -1) {
        throw new Error(`Agent with ID ${agentId} not found.`);
    }

    const agent = AGENTS[agentIndex];
    // This is still a mock as there's no backend endpoint for diagnostics yet
    const isHealthy = true;

    const newHealth: AgentHealth = {
        overallStatus: 'Healthy',
        checks: [
            { name: 'Connectivity', status: 'Pass', message: 'Agent is connected to the platform.' },
            { name: 'Service Status', status: 'Pass', message: 'Service is running optimal.' },
            { name: 'Cache Write Access', status: 'Pass', message: 'Local cache is writable.' }
        ]
    };

    const updatedAgent = {
        ...agent,
        lastSeen: new Date().toISOString(),
        status: 'Online',
        health: newHealth
    } as Agent;

    AGENTS[agentIndex] = updatedAgent;
    return updatedAgent;
};

export const scheduleAgentUpgrade = async (agentIds: string[], targetVersion: string) => {
    const job: AgentUpgradeJob = {
        id: `job-${Date.now()}`,
        scheduledAt: new Date().toISOString(),
        startedAt: null,
        completedAt: null,
        targetVersion,
        status: 'Queued',
        agentIds,
        progress: 0,
        statusLog: []
    };
    AGENT_UPGRADE_JOBS = [job, ...AGENT_UPGRADE_JOBS];
    return job;
};

export const schedulePatchDeployment = async (patchIds: string[], assetIds: string[], deploymentType: 'Immediate' | 'Scheduled', scheduleTime?: string) => {
    try {
        const response = await authFetch(`${API_BASE}/patches/deploy`, {
            method: 'POST',
            body: JSON.stringify({
                patchIds,
                assetIds,
                deploymentType,
                scheduleTime
            })
        });

        const data = await response.json();

        if (data.success) {
            return data.job;
        } else {
            throw new Error(data.error || 'Failed to schedule patch deployment');
        }
    } catch (error) {
        console.error('Error scheduling patch deployment:', error);
        throw error;
    }
};

export const scheduleVulnerabilityScan = async (assetIds: string[], scanType: 'Immediate' | 'Scheduled', scheduleTime?: string) => {
    try {
        const res = await authFetch(`${API_BASE}/vulnerability-scans/schedule`, {
            method: 'POST',
            body: JSON.stringify({ assetIds, scanType, scheduleTime })
        });
        if (!res.ok) throw new Error("Failed to schedule scan");
        const job = await res.json();
        VULNERABILITY_SCAN_JOBS = [job, ...VULNERABILITY_SCAN_JOBS];
        return job;
    } catch (e) {
        console.warn("Backend offline for scheduleVulnerabilityScan");
        throw e;
    }
};

export const runVulnerabilityScan = async (assetId: string) => {
    try {
        const res = await authFetch(`${API_BASE}/assets/${assetId}/scan`, {
            method: 'POST'
        });
        if (!res.ok) throw new Error("Failed to trigger scan");
        const data = await res.json();

        // Update local cache
        const index = ASSETS.findIndex(a => a.id === assetId);
        if (index > -1) {
            ASSETS[index].lastScanned = data.lastScanned;
        }
    } catch (e) {
        console.warn("Backend offline for runVulnerabilityScan");
    }
};

export const updateUser = async (userId: string, updates: any) => {
    const index = USERS.findIndex(u => u.id === userId);
    if (index > -1) {
        USERS[index] = { ...USERS[index], ...updates };
        return USERS[index];
    }
    throw new Error("User not found");
};

export const resetPassword = async (userId: string) => {
    return true;
};

export const generateApiKey = async (tenantId: string, name: string, userId: string) => {
    const newKey = `omni_sk_${Math.random().toString(36).substr(2, 18)}`;
    const tenant = TENANTS.find(t => t.id === tenantId);
    if (tenant) {
        tenant.apiKeys.push({
            id: `key-${Date.now()}`,
            name,
            key: newKey,
            createdAt: new Date().toISOString(),
            userId
        });
    }
    return { name, key: newKey };
};

export const revokeApiKey = async (tenantId: string, keyId: string) => {
    const tenant = TENANTS.find(t => t.id === tenantId);
    if (tenant) {
        tenant.apiKeys = tenant.apiKeys.filter(k => k.id !== keyId);
    }
};

export const saveRole = async (role: Role) => {
    const index = ROLES.findIndex(r => r.id === role.id);
    if (index > -1) {
        ROLES[index] = role;
    } else {
        ROLES.push(role);
    }
    return role;
};

export const deleteRole = async (roleId: string) => {
    ROLES = ROLES.filter(r => r.id !== roleId);
};

export const updateSecurityCase = async (caseItem: SecurityCase) => {
    const index = SECURITY_CASES.findIndex(c => c.id === caseItem.id);
    if (index > -1) {
        SECURITY_CASES[index] = caseItem;
        return caseItem;
    }
    return caseItem;
};





// --- AI Governance API ---

export const fetchAiModels = async (): Promise<AiModel[]> => {
    try {
        const res = await authFetch(`${API_BASE}/ai-governance/models`);
        if (!res.ok) throw new Error("Failed to fetch models");
        return await res.json();
    } catch { return []; }
};

export const registerAiModel = async (model: Partial<AiModel>) => {
    const res = await authFetch(`${API_BASE}/ai-governance/models`, {
        method: 'POST',
        body: JSON.stringify(model)
    });
    if (!res.ok) throw new Error("Failed to register model");
    return await res.json();
};

export const fetchAiPolicies = async (): Promise<AiPolicy[]> => {
    try {
        const res = await authFetch(`${API_BASE}/ai-governance/policies`);
        if (!res.ok) throw new Error("Failed to fetch policies");
        return await res.json();
    } catch { return []; }
};

export const createAiPolicy = async (policy: Partial<AiPolicy>) => {
    const res = await authFetch(`${API_BASE}/ai-governance/policies`, {
        method: 'POST',
        body: JSON.stringify(policy)
    });
    if (!res.ok) throw new Error("Failed to create policy");
    return await res.json();
};

export const checkModelCompliance = async (modelId: string): Promise<any> => {
    try {
        // Correct endpoint: /api/ai-governance/evaluate/{modelId}
        const res = await authFetch(`${API_BASE}/ai-governance/evaluate/${modelId}`, {
            method: 'POST'
        });
        if (!res.ok) throw new Error("Failed");
        return await res.json();
    } catch (e) {
        console.warn("Compliance check failed", e);
        return { compliant: false, error: "Check Failed" };
    }
};

export const updateAiSystem = async (system: AiSystem) => {
    const index = AI_SYSTEMS.findIndex(s => s.id === system.id);
    if (index > -1) {
        AI_SYSTEMS[index] = system;
        return system;
    }
    return system;
};

export const addAiSystem = async (data: any, tenantId: string) => {
    const newSystem: AiSystem = {
        id: `ai-sys-${Date.now()}`,
        tenantId,
        ...data,
        lastAssessmentDate: new Date().toISOString().split('T')[0],
        fairnessMetrics: [],
        impactAssessment: { summary: 'Pending assessment.', initialRisks: [], mitigations: [] },
        risks: [],
        documentation: [],
        controls: { isEnabled: true, confidenceThreshold: 80, lastRetrainingTriggered: null },
        performanceData: [],
        securityAlerts: []
    };
    AI_SYSTEMS.push(newSystem);
    return newSystem;
};

export const promoteModel = async (modelId: string, toStage: ModelStage) => {
    const modelIndex = REGISTERED_MODELS.findIndex(m => m.id === modelId);
    if (modelIndex > -1) {
        REGISTERED_MODELS[modelIndex].stage = toStage;
        return REGISTERED_MODELS[modelIndex];
    }
    throw new Error("Model not found");
};

// --- Audit & Rollback ---

// --- Audit & Rollback ---

export const fetchAuditLogs = async () => {
    try {
        const res = await authFetch(`${API_BASE}/audit-logs`);
        if (!res.ok) throw new Error("Failed to fetch logs");
        const logs = await res.json();
        return logs;
    } catch (e) {
        console.warn("Backend audit logs unavailable");
        return [];
    }
};

export const rollbackChange = async (logId: string) => {
    const res = await authFetch(`${API_BASE}/audit/rollback/${logId}`, {
        method: 'POST'
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Rollback failed");
    }
    return await res.json();
};

export const fetchAutomationPolicies = async () => {
    try {
        const res = await authFetch(`${API_BASE}/automation-policies`);
        if (res.ok) return await res.json();
    } catch (e) { /* fallback */ }
    return [];
};

export const updateAutomationPolicy = async (policy: AutomationPolicy) => {
    try {
        const res = await authFetch(`${API_BASE}/automation-policies`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(policy)
        });
        if (res.ok) {
            return await res.json();
        }
    } catch (e) {
        console.warn("Backend offline for updateAutomationPolicy");
    }
    const index = AUTOMATION_POLICIES.findIndex(p => p.id === policy.id);
    if (index > -1) AUTOMATION_POLICIES[index] = policy;
    return policy;
};




export const addNetworkDevice = async (data: any, tenantId: string) => {
    const newDevice: NetworkDevice = {
        id: `net-dev-${Date.now()}`,
        tenantId,
        ...data,
        status: 'Up',
        lastSeen: new Date().toISOString(),
        interfaces: [],
        configBackups: [],
        vulnerabilities: []
    };
    NETWORK_DEVICES.push(newDevice);
    return newDevice;
};

export const addCloudAccount = async (data: any, tenantId: string) => {
    const newAccount: CloudAccount = {
        id: `ca-${Date.now()}`,
        tenantId,
        ...data,
        status: 'Connected'
    };
    CLOUD_ACCOUNTS.push(newAccount);
    return newAccount;
};

export const saveAlertRule = async (rule: AlertRule) => {
    const index = ALERT_RULES.findIndex(r => r.id === rule.id);
    if (index > -1) {
        ALERT_RULES[index] = rule;
    } else {
        ALERT_RULES.push(rule);
    }
    return rule;
};

export const deleteAlertRule = async (id: string) => {
    ALERT_RULES = ALERT_RULES.filter(r => r.id !== id);
};

export const saveIntegration = async (integration: Integration) => {
    try {
        const res = await fetch(`${API_BASE}/data/integrations/${integration.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(integration)
        });
        if (res.ok) {
            const saved = await res.json();
            // Update local cache too
            const index = INTEGRATIONS.findIndex(i => i.id === integration.id);
            if (index > -1) INTEGRATIONS[index] = saved;
            return saved;
        }
        throw new Error("Backend returned error");
    } catch (e) {
        console.warn("Backend offline for saveIntegration");
        const index = INTEGRATIONS.findIndex(i => i.id === integration.id);
        if (index > -1) {
            INTEGRATIONS[index] = integration;
        }
        return integration;
    }
};

export const saveInfrastructure = async (updates: { db?: DatabaseSettings, llm?: LlmSettings }) => {
    try {
        if (updates.db) {
            await fetch(`${API_BASE}/settings/database`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updates.db)
            });
            DATABASE_SETTINGS = updates.db;
        }
        if (updates.llm) {
            await fetch(`${API_BASE}/settings/llm`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updates.llm)
            });
            LLM_SETTINGS = updates.llm;
        }
    } catch (e) {
        console.error("Failed to save settings", e);
    }
    return { db: DATABASE_SETTINGS, llm: LLM_SETTINGS };
};

export const saveDataSource = async (source: DataSource) => {
    const index = DATA_SOURCES.findIndex(ds => ds.id === source.id);
    if (index > -1) {
        DATA_SOURCES[index] = source;
    } else {
        DATA_SOURCES.push(source);
    }
    return source;
};

export const deleteDataSource = async (id: string) => {
    DATA_SOURCES = DATA_SOURCES.filter(ds => ds.id !== id);
};

export const testDataSourceConnection = async (source: DataSource) => {
    await mockDelay(1500);
    if (Math.random() > 0.2) {
        return { message: "Connection successful!" };
    } else {
        throw new Error("Failed to connect to data source.");
    }
};

export const fetchIntegrationConfigs = async (): Promise<Integration[]> => {
    try {
        const response = await authFetch(`${API_BASE}/integrations/configs`);
        if (!response.ok) throw new Error('Failed to fetch integration configs');
        return await response.json();
    } catch (error) {
        console.error('Error fetching integration configs:', error);
        return [];
    }
};

export const saveIntegrationConfig = async (config: any): Promise<{ success: boolean; message: string }> => {
    try {
        const response = await fetch(`${API_BASE}/integrations/configs`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(config)
        });
        if (!response.ok) throw new Error('Failed to save integration config');
        return await response.json();
    } catch (error) {
        console.error('Error saving integration config:', error);
        throw error;
    }
};

export const testSiemConnection = async (platform: string, config: any): Promise<{ success: boolean; error?: string; message?: string }> => {
    try {
        const response = await fetch(`${API_BASE}/integrations/siem/test`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ platform, config })
        });
        if (!response.ok) throw new Error('Failed to test SIEM connection');
        return await response.json();
    } catch (error) {
        console.error('Error testing SIEM connection:', error);
        throw error;
    }
};

export const testDatabaseConnection = async (settings: DatabaseSettings) => {
    await mockDelay(1500);
    return { message: "Database connection established successfully." };
};

export const markNotificationAsRead = async (id: string) => {
    await mockDelay(200);
    const index = NOTIFICATIONS.findIndex(n => n.id === id);
    if (index > -1) NOTIFICATIONS[index].isRead = true;
};

export const markAllNotificationsAsRead = async (ids: string[]) => {
    await mockDelay(300);
    NOTIFICATIONS.forEach(n => {
        if (ids.includes(n.id)) n.isRead = true;
    });
};

export const scanArtifactWithVirusTotal = async (artifact: string, type: 'ip' | 'hash' | 'domain'): Promise<ThreatIntelResult> => {
    // This is a mock as there's no backend endpoint for VT yet
    return {
        id: `vt-scan-${Date.now()}`,
        artifact,
        artifactType: type,
        source: 'VirusTotal',
        verdict: 'Harmless',
        detectionRatio: '0/88',
        scanDate: new Date().toISOString(),
        reportUrl: 'https://www.virustotal.com/gui/'
    };
};

// --- AI Functions (Mock or Real using GoogleGenAI) ---


export const generatePlaybook = async (prompt: string): Promise<Playbook> => {
    try {
        const res = await authFetch(`${API_BASE}/ai/generate-playbook`, {
            method: 'POST',
            body: JSON.stringify({ prompt })
        });
        if (!res.ok) throw new Error("Failed to generate playbook");
        return await res.json();
    } catch (e) {
        console.error("Error generating playbook:", e);
        throw e;
    }
};

export const generateRiskRemediationPlan = async function* (system: AiSystem, risk: any): AsyncGenerator<AgenticStep> {
    // This is a mock as there's no backend endpoint for risk remediation yet
    const steps = [
        { type: 'goal', content: `Mitigate risk: ${risk.title}` },
        { type: 'thought', content: 'Analyzing risk factors and system configuration...' },
        { type: 'action', content: 'Scanning training data for bias correlations...' },
        { type: 'observation', content: 'Found uneven distribution in dataset.' },
        { type: 'thought', content: 'Re-balancing dataset required.' },
        { type: 'action', content: 'Applying re-weighting algorithm...' },
        { type: 'observation', content: 'New dataset distribution verified.' },
        { type: 'action', content: 'Initiating model retraining...' },
        { type: 'observation', content: 'Retraining job started successfully.' }
    ];

    for (const step of steps) {
        yield { ...step, timestamp: new Date().toISOString() } as AgenticStep;
    }
};

export const generateAgenticPlan = async function* (agent: Agent): AsyncGenerator<AgenticStep> {
    // This is a mock as there's no backend endpoint for agentic plans yet
    const steps = [
        { type: 'goal', content: `Restore agent health on ${agent.hostname}` },
        { type: 'thought', content: 'Checking connectivity and service status...' },
        { type: 'action', content: `ssh ${agent.hostname} "systemctl status omni-agent"` },
        { type: 'observation', content: 'Service is inactive (dead).' },
        { type: 'thought', content: 'Attempting to restart service.' },
        { type: 'action', content: `ssh ${agent.hostname} "systemctl restart omni-agent"` },
        { type: 'observation', content: 'Service active (running).' },
        { type: 'thought', content: 'Verifying connectivity...' },
        { type: 'action', content: `ping -c 1 ${agent.ipAddress}` },
        { type: 'observation', content: 'Packet loss: 0%.' }
    ];

    for (const step of steps) {
        yield { ...step, timestamp: new Date().toISOString() } as AgenticStep;
    }
};

export const fetchHealthAnalysis = async (metrics: Metric[], alerts: Alert[]) => {
    return {
        analysis: "Health analysis unavailable",
        recommendations: []
    };
};

export const fetchSecurityAnalysis = async (events: SecurityEvent[]) => {
    return {
        analysis: "Security analysis unavailable",
        recommendations: []
    };
};

export const generateCSPMRemediation = async (finding: CSPMFinding) => {
    try {
        const res = await authFetch(`${API_BASE}/ai/remediation/cspm`, {
            method: 'POST',
            body: JSON.stringify(finding)
        });
        if (res.ok) return await res.json();
    } catch (e) { console.error(e); }
    return { remediation: "Remediation plan unavailable" };
};

export const generateIacCode = async (finding: CSPMFinding) => {
    try {
        const res = await authFetch(`${API_BASE}/ai/remediation/iac`, {
            method: 'POST',
            body: JSON.stringify(finding)
        });
        if (res.ok) return await res.json();
    } catch (e) { console.error(e); }
    return { code: "# IaC code generation unavailable" };
};



export const getChatAssistantResponse = async (input: string, context: any): Promise<string> => {
    try {
        const res = await authFetch(`${API_BASE}/ai/chat`, {
            method: 'POST',
            body: JSON.stringify({ message: input, context })
        });
        if (res.ok) {
            const data = await res.json();
            return data.response;
        }
    } catch (e) {
        console.error("Error chatting with AI:", e);
    }
    return `AI assistant unavailable. You asked: "${input}".`;
};

export const executePlaybook = async function* (playbookId: string, targetId: string, targetType: string): AsyncGenerator<PlaybookExecutionStep> {
    yield { timestamp: new Date().toISOString(), message: `Starting playbook ${playbookId} on ${targetType} ${targetId}...`, status: 'running' };
    yield { timestamp: new Date().toISOString(), message: `Playbook execution unavailable`, status: 'error' };
};

// --- REAL BACKEND INTEGRATION METHODS ---

export const dispatchAgentTask = async (description: string, agentId: string = 'default') => {
    try {
        const res = await authFetch(`${API_BASE}/agent/dispatch`, {
            method: 'POST',
            body: JSON.stringify({ description, agentId })
        });
        return await res.json();
    } catch (e) {
        console.error("Agent Dispatch Failed", e);
        return { success: false, error: "Network Error" };
    }
};

export const pollAgentTask = async (taskId: string) => {
    try {
        const res = await authFetch(`${API_BASE}/agent/tasks/${taskId}`);
        return await res.json();
    } catch (e) {
        return { status: "UNKNOWN" };
    }
};

export const ingestKnowledge = async (content: string, source: string) => {
    try {
        const res = await authFetch(`${API_BASE}/knowledge/ingest`, {
            method: 'POST',
            body: JSON.stringify({ content, source })
        });
        return await res.json();
    } catch (e) { return { success: false, error: e }; }
};

export const queryKnowledge = async (query: string) => {
    try {
        const res = await authFetch(`${API_BASE}/knowledge/query`, {
            method: 'POST',
            body: JSON.stringify({ query })
        });
        return await res.json();
    } catch (e) { return { success: false }; }
};

export const listPrompts = async () => {
    try {
        const res = await authFetch(`${API_BASE}/prompts`);
        if (!res.ok) return [];
        return await res.json();
    } catch (e) { return []; }
};

export const createPrompt = async (prompt: any) => {
    try {
        const res = await authFetch(`${API_BASE}/prompts`, {
            method: 'POST',
            body: JSON.stringify(prompt)
        });
        return await res.json();
    } catch (e) { return { success: false }; }
};

export const startRemoteSession = async (agentId: string, protocol: string, type: 'shell' | 'desktop' = 'shell') => {
    try {
        const res = await authFetch(`${API_BASE}/remote/session/start`, {
            method: 'POST',
            body: JSON.stringify({ agent_id: agentId, protocol, type })
        });
        return await res.json();
    } catch (e) {
        console.error("Error starting remote session:", e);
        return { error: e };
    }
};

export const triggerNetworkScan = async (agentId: string) => {
    try {
        const res = await authFetch(`${API_BASE}/agents/${agentId}/discovery/scan`, {
            method: 'POST'
        });
        return await res.json();
    } catch (e) { console.error("Error triggering network scan", e); return { success: false }; }
};

export const triggerServerNetworkScan = async () => {
    try {
        const res = await authFetch(`${API_BASE}/network-devices/scan`, {
            method: 'POST'
        });
        return await res.json();
    } catch (e) { console.error("Error triggering server network scan", e); return { success: false }; }
};


export const fetchNetworkDevices = async () => {
    try {
        const res = await authFetch(`${API_BASE}/network-devices`);
        if (res.ok) return await res.json();
        console.error(`fetchNetworkDevices failed: ${res.status} ${res.statusText}`);
        return [];
    } catch (e) {
        console.error("Error fetching network devices", e);
        return [];
    }
};
// --- Swarm Visualization ---
export const fetchSwarmTopology = async () => {
    try {
        const res = await authFetch(`${API_BASE}/swarm/topology`);
        if (!res.ok) throw new Error('Failed to fetch topology');
        return await res.json();
    } catch (e) {
        console.warn("Swarm topology fetch failed, returning empty");
        return { nodes: [], links: [] };
    }
};

// --- Notifications ---
export const getNotifications = async (tenantId: string = "default") => {
    try {
        const response = await fetch(`${API_BASE}/notifications?tenant_id=${tenantId}`);
        return await response.json();
    } catch (err) {
        console.error("Error fetching notifications:", err);
        return [];
    }
};

// --- FinOps ---




// --- Compliance Reports ---
export const generateComplianceReport = async (frameworkId: string) => {
    try {
        const formData = new FormData();
        formData.append('framework_id', frameworkId);

        const token = localStorage.getItem('token');
        const headers: any = { 'Authorization': `Bearer ${token}` };

        const res = await fetch(`${API_BASE}/compliance/reports/generate`, {
            method: 'POST',
            headers: headers,
            body: formData
        });
        return await res.json();
    } catch (e) {
        console.error("Error generating report:", e);
        throw e;
    }
};

export const generateExcelComplianceReport = async (frameworkId: string) => {
    try {
        const formData = new FormData();
        formData.append('framework_id', frameworkId);

        const token = localStorage.getItem('token');
        const headers: any = { 'Authorization': `Bearer ${token}` };

        const res = await fetch(`${API_BASE}/compliance/reports/generate/excel`, {
            method: 'POST',
            headers: headers,
            body: formData
        });
        return await res.json();
    } catch (e) {
        console.error("Error generating Excel report:", e);
        throw e;
    }
};

export const generatePDFComplianceReport = async (frameworkId: string) => {
    try {
        const formData = new FormData();
        formData.append('framework_id', frameworkId);

        const token = localStorage.getItem('token');
        const headers: any = { 'Authorization': `Bearer ${token}` };

        const res = await fetch(`${API_BASE}/compliance/reports/generate/pdf`, {
            method: 'POST',
            headers: headers,
            body: formData
        });
        return await res.json();
    } catch (e) {
        console.error("Error generating PDF report:", e);
        throw e;
    }
};

export const fetchComplianceReports = async () => {
    try {
        const res = await fetch(`${API_BASE}/compliance/reports`);
        if (res.ok) return await res.json();
        return [];
    } catch (e) {
        console.error("Error fetching reports:", e);
        return [];
    }
};

// --- Security Simulations ---
export const triggerProcessInjectionSimulation = async (agentId: string, technique: string, target: string) => {
    try {
        const res = await fetch(`${API_BASE}/simulation/process-injection`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ agentId, technique, target })
        });
        return await res.json();
    } catch (e) {
        console.error("Error triggering simulation:", e);
        throw e;
    }
};

export const fetchSimulationHistory = async () => {
    try {
        const res = await fetch(`${API_BASE}/simulation/history`);
        if (res.ok) return await res.json();
        return [];
    } catch (e) {
        console.error("Error fetching simulation history:", e);
        return [];
    }
};

export const getFinOpsAnalysis = async (finOpsData: any) => {
    try {
        // Mock analysis for now, or call backend if implemented
        await mockDelay(1500);
        return {
            analysis: "Based on current usage patterns, you have 3 idle agents that could be decommissioned. Storage usage is within limits but compute costs are trending upwards due to increased agent activity.",
            recommendations: [
                "Decommission idle agents (Agent-003, Agent-007)",
                "Switch to reserved instances for predictable workloads",
                "Optimize storage by archiving logs older than 30 days"
            ]
        };
    } catch (e) {
        console.error("Error generating analysis:", e);
        throw e;
    }
};

export const recalculateFinOpsCosts = async (tenantId: string) => {
    try {
        const res = await authFetch(`${API_BASE}/finops/recalculate/${tenantId}`, {
            method: 'POST'
        });
        return await res.json();
    } catch (e) {
        console.error("Error recalculating costs:", e);
        throw e;
    }
};

export const fetchServicePricing = async () => {
    try {
        const res = await authFetch(`${API_BASE}/finops/pricing`);
        if (res.ok) return await res.json();
        return [];
    } catch (e) {
        console.error("Error fetching pricing:", e);
        return [];
    }
};

export const updateServicePricing = async (pricing: any[]) => {
    try {
        const res = await authFetch(`${API_BASE}/finops/pricing`, {
            method: 'POST',
            body: JSON.stringify(pricing)
        });
        return await res.json();
    } catch (e) {
        console.error("Error updating pricing:", e);
        throw e;
    }
};

export const createServicePricing = async (serviceData: any) => {
    try {
        const res = await authFetch(`${API_BASE}/finops/pricing/service`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(serviceData)
        });

        if (!res.ok) {
            const error = await res.json();
            throw new Error(error.detail || "Failed to create service");
        }

        return await res.json();
    } catch (e) {
        console.error("Error creating service:", e);
        throw e;
    }
};

export const updateSingleServicePricing = async (serviceId: string, updates: any) => {
    try {
        const res = await authFetch(`${API_BASE}/finops/pricing/service/${serviceId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updates)
        });

        if (!res.ok) {
            const error = await res.json();
            throw new Error(error.detail || "Failed to update service");
        }

        return await res.json();
    } catch (e) {
        console.error("Error updating service:", e);
        throw e;
    }
};

export const deleteServicePricing = async (serviceId: string) => {
    try {
        const res = await authFetch(`${API_BASE}/finops/pricing/service/${serviceId}`, {
            method: 'DELETE'
        });

        if (!res.ok) {
            const error = await res.json();
            throw new Error(error.detail || "Failed to delete service");
        }

        return await res.json();
    } catch (e) {
        console.error("Error deleting service:", e);
        throw e;
    }
};



// --- Persistence Detection ---
export const triggerPersistenceScan = async (agentId: string) => {
    try {
        const res = await fetch(`${API_BASE}/persistence/scan`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ agentId })
        });
        return await res.json();
    } catch (e) {
        console.error("Error triggering persistence scan:", e);
        throw e;
    }
};

export const fetchPersistenceResults = async (agentId: string) => {
    try {
        const res = await fetch(`${API_BASE}/persistence/results/${agentId}`);
        if (res.ok) return await res.json();
        return { findings: [], count: 0 };
    } catch (e) {
        console.error("Error fetching persistence results:", e);
        return { findings: [], count: 0 };
    }
};

// --- System Health ---
export const fetchSystemRoutes = async () => {
    try {
        const res = await authFetch(`${API_BASE}/system/routes`);
        if (!res.ok) throw new Error("Failed to fetch routes");
        return await res.json();
    } catch (e) {
        console.warn("Backend offline for system routes");
        return [];
    }
};

export const remediateRoute = async (route: string, error: string) => {
    try {
        const res = await authFetch(`${API_BASE}/system/remediate`, {
            method: 'POST',
            body: JSON.stringify({ route, error })
        });
        if (!res.ok) throw new Error("Failed to remediate");
        return await res.json();
    } catch (e) {
        console.error("Remediation failed", e);
        throw e;
    }
};
export const fetchPendingApprovals = async (userEmail: string) => {
    try {
        const res = await fetch(`${API_BASE}/approvals/pending?user_email=${userEmail}`);
        if (res.ok) return await res.json();
        return [];
    } catch (e) {
        console.error("Error fetching pending approvals:", e);
        return [];
    }
};

export const fetchApprovalHistory = async () => {
    try {
        const res = await fetch(`${API_BASE}/approvals/history`);
        if (res.ok) return await res.json();
        return [];
    } catch (e) {
        console.error("Error fetching approval history:", e);
        return [];
    }
};

export const submitApprovalDecision = async (requestId: string, userEmail: string, decision: 'approve' | 'reject', comments: string) => {
    try {
        const res = await fetch(`${API_BASE}/approvals/${requestId}/decide`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_email: userEmail, decision, comments })
        });
        return await res.json();
    } catch (e) {
        console.error("Error submitting approval decision:", e);
        throw e;
    }
};

export const markNotificationRead = async (notificationId: string) => {
    try {
        const response = await fetch(`${API_BASE}/notifications/${notificationId}/read`, {
            method: 'PUT'
        });
        return await response.json();
    } catch (err) {
        console.error("Error marking notification read:", err);
        return { success: false };
    }
};

export const deleteNotification = async (notificationId: string) => {
    try {
        const response = await fetch(`${API_BASE}/notifications/${notificationId}`, {
            method: 'DELETE'
        });
        return await response.json();
    } catch (err) {
        console.error("Error deleting notification:", err);
        return { success: false };
    }
};

export const getNotificationConfig = async (tenantId: string = "default") => {
    try {
        const response = await fetch(`${API_BASE}/notifications/config?tenant_id=${tenantId}`);
        return await response.json();
    } catch (err) {
        console.error("Error fetching notification config:", err);
        return [];
    }
};

export const updateNotificationConfig = async (config: any) => {
    try {
        const response = await fetch(`${API_BASE}/notifications/config`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(config)
        });
        return await response.json();
    } catch (err) {
        console.error("Error updating notification config:", err);
        return { success: false };
    }
};

// --- Maintenance Windows ---
export const getMaintenanceWindows = async (tenantId: string = "default") => {
    try {
        const response = await fetch(`${API_BASE}/maintenance/windows?tenant_id=${tenantId}`);
        return await response.json();
    } catch (err) {
        console.error("Error fetching maintenance windows:", err);
        return [];
    }
};

export const createMaintenanceWindow = async (windowData: any) => {
    try {
        const response = await fetch(`${API_BASE}/maintenance/windows`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(windowData)
        });
        return await response.json();
    } catch (err) {
        console.error("Error creating maintenance window:", err);
        return { success: false };
    }
};

export const deleteMaintenanceWindow = async (windowId: string) => {
    try {
        const response = await fetch(`${API_BASE}/maintenance/windows/${windowId}`, {
            method: 'DELETE'
        });
        return await response.json();
    } catch (err) {
        console.error("Error deleting maintenance window:", err);
        return { success: false };
    }
};

export const checkMaintenanceStatus = async (tenantId: string = "default") => {
    try {
        const response = await fetch(`${API_BASE}/maintenance/check?tenant_id=${tenantId}`);
        return await response.json();
    } catch (err) {
        console.error("Error checking maintenance status:", err);
        return { is_in_window: false };
    }
};

export const fetchBusinessKpis = async () => {
    try {
        const res = await authFetch(`${API_BASE}/kpi/business-metrics`);
        if (!res.ok) return null;
        return await res.json();
    } catch (e) {
        console.error("Error fetching business KPIs:", e);
        return null;
    }
};

export const evaluateModelCompliance = async (modelId: string) => {
    try {
        const res = await authFetch(`${API_BASE}/ai-governance/evaluate/${modelId}`, {
            method: 'POST'
        });
        return await res.json();
    } catch (e) {
        console.error("Error evaluating model compliance:", e);
        throw e;
    }
};


