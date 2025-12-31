
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
// ... imports
import { AuditLog as AuditLogComponent } from './components/AuditLog';

import { LoginPage } from './components/LoginPage';
import { Dashboard } from './components/Dashboard';
import { ReportingDashboard } from './components/ReportingDashboard';
import { AgentsDashboard } from './components/AgentsDashboard';
import { AssetManagementDashboard } from './components/AssetManagementDashboard';
import PatchManagementDashboard from './components/PatchManagementDashboard';
import VulnerabilityManagement from './components/VulnerabilityManagement';
import { SoftwareUpdateManagement } from './components/SoftwareUpdateManagement';
import { CloudSecurityDashboard } from './components/CloudSecurityDashboard';
import { SecurityDashboard } from './components/SecurityDashboard';
import { ComplianceDashboard } from './components/ComplianceDashboard';
import { AIGovernanceDashboard } from './components/AIGovernanceDashboard';
import { FinOpsDashboard } from './components/FinOpsDashboard';
import { FinOpsBillingPage } from './components/FinOpsBillingPage';
import { AuditLogDashboard } from './components/AuditLogDashboard';
import { SecurityAuditDashboard } from './components/SecurityAuditDashboard';
import { SettingsDashboard } from './components/SettingsDashboard';
import { TenantManagementDashboard } from './components/TenantManagementDashboard';
import { AddNewTenantModal } from './components/AddNewTenantModal';
import { ManageTenantModal } from './components/ManageTenantModal';
import { RegisterAgentModal } from './components/RegisterAgentModal';
import { ChatFab } from './components/ChatFab';
import { ChatAssistant } from './components/ChatAssistant';
import { AICommandBar, Command } from './components/AICommandBar';
import { LogExplorerDashboard } from './components/LogExplorerDashboard';
import { ThreatHuntingDashboard } from './components/ThreatHuntingDashboard';
import { ThreatIntelFeed } from './components/ThreatIntelFeed';
import { ThreatIntelModal } from './components/ThreatIntelModal';
import { UserProfilePage } from './components/UserProfilePage';
import { AutomationPoliciesDashboard } from './components/AutomationPoliciesDashboard';
import { DevSecOpsDashboard } from './components/DevSecOpsDashboard';
import { DeveloperHubDashboard } from './components/DeveloperHubDashboard';
import { IncidentImpactDashboard } from './components/IncidentImpactDashboard';
import { ProactiveInsightsDashboard } from './components/ProactiveInsightsDashboard';
import { DistributedTracingDashboard } from './components/DistributedTracingDashboard';
import { DataSecurityDashboard } from './components/DataSecurityDashboard';
import { AttackPathDashboard } from './components/AttackPathDashboard';
import { ServiceCatalogDashboard } from './components/ServiceCatalogDashboard';
import { DoraMetricsDashboard } from './components/DoraMetricsDashboard';
import { ChaosEngineeringDashboard } from './components/ChaosEngineeringDashboard';
import { NetworkObservabilityDashboard } from './components/NetworkObservabilityDashboard';
import { CXODashboard } from './components/CXODashboard';
import { ServicePricing } from './components/ServicePricing';
import { ServicePricingPage } from './components/ServicePricingPage';
import TaskList from './components/TaskList';
import TaskForm from './components/TaskForm';
// 2030 Industry Features
import { WebhookManagement } from './components/WebhookManagement';
import { SustainabilityDashboard } from './components/SustainabilityDashboard';
import { ZeroTrustQuantumDashboard } from './components/ZeroTrustQuantumDashboard';
import { UnifiedFutureOpsDashboard } from './components/UnifiedFutureOpsDashboard';
import LLMOpsDashboard from './components/LLMOpsDashboard';
import { JobsDashboard } from './components/JobsDashboard';
import { SoftwareDeployment } from './components/SoftwareDeployment';
import { PlaybookBuilder } from './components/PlaybookBuilder';
import { SecuritySimulation } from './components/SecuritySimulation';
import { PersistenceDashboard } from './components/PersistenceDashboard';
import { MultiStepApprovalDashboard } from './components/MultiStepApprovalDashboard';
import { SwarmDashboard } from './components/SwarmDashboard';
import { AdvancedBiDashboard } from './components/AdvancedBiDashboard';
import { ApiStatusDashboard } from './components/ApiStatusDashboard';
import { Theme, ThemeContext } from './contexts/ThemeContext';
import { UserContext } from '@/contexts/UserContext';

import * as api from './services/apiService';
// WebSocket for real-time notifications
import { socketService } from './services/socketService';
import { AppView, User, Role, Tenant, Metric, Alert, ComplianceFramework, AiSystem, Asset, Patch, SecurityCase, Playbook, SecurityEvent, CloudAccount, CSPMFinding, Notification, AuditLog, Integration, AlertRule, Agent, DatabaseSettings, LlmSettings, DataSource, Sbom, SoftwareComponent, AgentUpgradeJob, PatchDeploymentJob, Permission, Filter, LogEntry, UebaFinding, ModelExperiment, RegisteredModel, ModelStage, AutomationPolicy, SastFinding, CodeRepository, ApiDocEndpoint, IncidentImpactGraph, NewUserPayload, AgentPlatform, SubscriptionTier, SensitiveDataFinding, AttackPath, ServiceTemplate, ProvisionedService, DoraMetrics, ChaosExperiment, ProactiveInsight, Trace, ServiceMap, VulnerabilityScanJob, NetworkDevice, ThreatIntelResult, NewTenantPayload, Task, Priority, AssetCompliance } from './types';
import { SUBSCRIPTION_TIERS } from './constants';
import { AlertTriangleIcon } from './components/icons';
import {
  ASSETS_DATA, PATCHES_DATA, SECURITY_EVENTS_DATA, COMPLIANCE_DATA, AI_SYSTEMS_DATA, PATCH_DEPLOYMENT_JOBS_DATA,
  VULNERABILITY_SCAN_JOBS_DATA, CLOUD_ACCOUNTS_DATA, CSPM_FINDINGS_DATA, NOTIFICATIONS_DATA, AUDIT_LOGS_DATA, INTEGRATIONS_DATA, ALERT_RULES_DATA,
  USERS_DATA, ROLES_DATA, TENANTS_DATA,
  DATA_SOURCES_DATA, SBOMS_DATA, SOFTWARE_COMPONENTS_DATA, AGENT_UPGRADE_JOBS_DATA, LOGS_DATA, UEBA_FINDINGS_DATA,
  MODEL_EXPERIMENTS_DATA, REGISTERED_MODELS_DATA, AUTOMATION_POLICIES_DATA, SAST_FINDINGS_DATA, CODE_REPOSITORIES_DATA, SENSITIVE_DATA_FINDINGS_DATA,
  ATTACK_PATHS_DATA, SERVICE_TEMPLATES_DATA, PROVISIONED_SERVICES_DATA, DORA_METRICS_DATA, CHAOS_EXPERIMENTS_DATA, PROACTIVE_INSIGHTS_DATA,
  TRACES_DATA, SERVICE_MAP_DATA, THREAT_INTEL_FEED_DATA, ASSET_COMPLIANCE_DATA
} from './data';

// API Base URL
const API_BASE = 'http://localhost:5000/api';

// FIX: Added mappings for new AppViews to satisfy the Record type.
const viewPermissionMap: Record<AppView, Permission> = {
  dashboard: 'view:dashboard',
  cxoDashboard: 'view:cxo_dashboard',
  reporting: 'view:reporting',
  agents: 'view:agents',
  assetManagement: 'view:assets',
  patchManagement: 'view:patching',
  vulnerabilityManagement: 'view:patching',
  softwareUpdates: 'view:software_updates',
  cloudSecurity: 'view:cloud_security',
  security: 'view:security',
  compliance: 'view:compliance',
  aiGovernance: 'view:ai_governance',
  finops: 'view:finops',
  auditLog: 'view:audit_log',
  settings: 'manage:settings',
  tenantManagement: 'manage:tenants',
  swarm: 'view:dashboard',
  logExplorer: 'view:logs',
  threatHunting: 'view:threat_hunting',
  profile: 'view:profile',
  automation: 'view:automation',
  devsecops: 'view:devsecops',
  sbom: 'view:sbom', // Added mapping for SBOM view
  developer_hub: 'view:developer_hub',
  incidentImpact: 'investigate:security',
  playbooks: 'manage:playbooks',
  threatIntelligence: 'view:security',
  proactiveInsights: 'view:insights',
  distributedTracing: 'view:tracing',
  dataSecurity: 'view:dspm',
  attackPath: 'view:attack_path',
  serviceCatalog: 'view:service_catalog',
  doraMetrics: 'view:dora_metrics',
  chaosEngineering: 'view:chaos',
  networkObservability: 'view:network',
  servicePricing: 'manage:pricing',
  tasks: 'view:profile',
  softwareDeployment: 'view:software_deployment',
  // 2030 Industry Features
  webhooks: 'manage:settings',
  sustainability: 'view:dashboard',
  llmops: 'view:ai_governance',
  zeroTrustQuantum: 'view:security',
  futureOps: 'view:dashboard',
  unifiedOps: 'view:dashboard',
  jobs: 'view:dashboard',
  securitySimulation: 'view:security',
  persistenceDetection: 'view:security',
  approvalWorkflows: 'view:ai_governance',
  biDashboard: 'view:reporting',
  systemHealth: 'manage:settings',
  persistence: 'view:persistence',
  securityAudit: 'view:security_audit',
  advancedBi: 'view:advanced_bi',
};

const App: React.FC = () => {
  // Global App State
  const [theme, setTheme] = useState<Theme>('light');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState<AppView>('patchManagement');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [viewingTenantId, setViewingTenantId] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isCommandBarOpen, setIsCommandBarOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filter State for Dashboards
  const [agentFilters, setAgentFilters] = useState<Filter[]>([]);
  const [assetFilters, setAssetFilters] = useState<Filter[]>([]);
  const [viewingImpactFor, setViewingImpactFor] = useState<{ type: 'alert' | 'case', id: string } | null>(null);


  // Data State
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [complianceFrameworks, setComplianceFrameworks] = useState<ComplianceFramework[]>([]);
  const [aiSystems, setAiSystems] = useState<AiSystem[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [patches, setPatches] = useState<Patch[]>([]);
  const [securityCases, setSecurityCases] = useState<SecurityCase[]>([]);
  const [playbooks, setPlaybooks] = useState<Playbook[]>([]);
  const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>([]);
  const [cloudAccounts, setCloudAccounts] = useState<CloudAccount[]>([]);
  const [cspmFindings, setCspmFindings] = useState<CSPMFinding[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [alertRules, setAlertRules] = useState<AlertRule[]>([]);
  const [historicalData, setHistoricalData] = useState<any>({});
  const [agents, setAgents] = useState<Agent[]>([]);
  const [agentsRefreshInterval, setAgentsRefreshInterval] = useState<NodeJS.Timeout | null>(null);
  const [databaseSettings, setDatabaseSettings] = useState<DatabaseSettings | null>(null);
  const [llmSettings, setLlmSettings] = useState<LlmSettings | null>(null);
  const [dataSources, setDataSources] = useState<DataSource[]>([]);
  const [sboms, setSboms] = useState<Sbom[]>([]);
  const [softwareComponents, setSoftwareComponents] = useState<SoftwareComponent[]>([]);
  const [agentUpgradeJobs, setAgentUpgradeJobs] = useState<AgentUpgradeJob[]>([]);
  const [patchDeploymentJobs, setPatchDeploymentJobs] = useState<PatchDeploymentJob[]>([]);
  const [vulnerabilityScanJobs, setVulnerabilityScanJobs] = useState<VulnerabilityScanJob[]>([]);
  const [networkDevices, setNetworkDevices] = useState<NetworkDevice[]>([]);
  const [threatIntelFeed, setThreatIntelFeed] = useState<ThreatIntelResult[]>([]);
  const [threatIntelModalResult, setThreatIntelModalResult] = useState<ThreatIntelResult | null>(null);
  const [assetComplianceData, setAssetComplianceData] = useState<AssetCompliance[]>([]);

  // Future-proofing data state
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [uebaFindings, setUebaFindings] = useState<UebaFinding[]>([]);
  const [modelExperiments, setModelExperiments] = useState<ModelExperiment[]>([]);
  const [registeredModels, setRegisteredModels] = useState<RegisteredModel[]>([]);
  const [automationPolicies, setAutomationPolicies] = useState<AutomationPolicy[]>([]);
  const [sastFindings, setSastFindings] = useState<SastFinding[]>([]);
  const [codeRepositories, setCodeRepositories] = useState<CodeRepository[]>([]);
  const [apiDocs, setApiDocs] = useState<ApiDocEndpoint[]>([]);
  const [incidentImpactGraph, setIncidentImpactGraph] = useState<IncidentImpactGraph | null>(null);
  const [sensitiveDataFindings, setSensitiveDataFindings] = useState<SensitiveDataFinding[]>([]);
  const [attackPaths, setAttackPaths] = useState<AttackPath[]>([]);
  const [serviceTemplates, setServiceTemplates] = useState<ServiceTemplate[]>([]);
  const [provisionedServices, setProvisionedServices] = useState<ProvisionedService[]>([]);
  const [doraMetrics, setDoraMetrics] = useState<DoraMetrics[]>([]);
  const [chaosExperiments, setChaosExperiments] = useState<ChaosExperiment[]>([]);
  const [proactiveInsights, setProactiveInsights] = useState<ProactiveInsight[]>([]);
  const [traces, setTraces] = useState<Trace[]>([]);
  const [serviceMap, setServiceMap] = useState<ServiceMap | null>(null);
  const [myTasks, setMyTasks] = useState<Task[]>([]);

  // Modal State
  const [isAddTenantModalOpen, setIsAddTenantModalOpen] = useState(false);
  const [managingTenant, setManagingTenant] = useState<Tenant | null>(null);
  const [isRegisterAgentModalOpen, setIsRegisterAgentModalOpen] = useState(false);
  const [newlyGeneratedKey, setNewlyGeneratedKey] = useState<{ name: string, key: string } | null>(null);

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Hash Navigation Effect
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.slice(1).toLowerCase(); // remove '#'
      if (!hash) return;

      // Explicit mapping for friendlier URLs
      const hashToView: Record<string, AppView> = {
        'assets': 'assetManagement',
        'agents': 'agents',
        'patching': 'patchManagement',
        'security': 'security',
        'compliance': 'compliance',
        'aigovernance': 'aiGovernance',
      };

      const view = hashToView[hash] || Object.keys(viewPermissionMap).find(key => key.toLowerCase() === hash) as AppView | undefined;

      if (view) {
        handleSetCurrentView(view);
      }
    };

    // Handle initial hash
    handleHashChange();

    // Listen for changes
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [currentUser]); // Re-run when user logs in to ensure we navigate to the hash view


  // Command Bar key listener
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'k') {
        event.preventDefault();
        setIsCommandBarOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const [isBackendConnected, setIsBackendConnected] = useState(true);

  // Data Loading Function
  const loadAllData = useCallback(async () => {
    // Prevent unauthenticated calls which trigger redirect loops
    const token = localStorage.getItem('token');
    if (!token) {
      console.warn("Skipping loadAllData: No token found");
      return;
    }

    try {
      const results = await Promise.allSettled([
        api.fetchUsers(), api.fetchRoles(), api.fetchTenants(), api.fetchMetrics(),
        api.fetchAlerts(), api.fetchComplianceFrameworks(), api.fetchAiSystems(),
        api.fetchAssets(), api.fetchPatches(), api.fetchSecurityCases(),
        api.fetchPlaybooks(), api.fetchSecurityEvents(), api.fetchCloudAccounts(),
        api.fetchCspmFindings(), api.fetchNotifications(), api.fetchAuditLogs(),
        api.fetchIntegrations(), api.fetchAlertRules(), api.fetchHistoricalData(viewingTenantId || undefined),
        api.fetchAgents(), api.fetchDatabaseSettings(), api.fetchLlmSettings(),
        api.fetchDataSources(), api.fetchSboms(), api.fetchSoftwareComponents(),
        api.fetchAgentUpgradeJobs(), api.fetchPatchDeploymentJobs(), api.fetchVulnerabilityScanJobs(), api.fetchLogs(), api.fetchUebaFindings(),
        api.fetchModelExperiments(), api.fetchRegisteredModels(), api.fetchAutomationPolicies(),
        api.fetchSastFindings(), api.fetchCodeRepositories(), api.fetchApiDocs(),
        api.fetchIncidentImpactGraph('dummy-id'), api.fetchSensitiveDataFindings(),
        api.fetchAttackPaths(), api.fetchServiceTemplates(), api.fetchProvisionedServices(),
        api.fetchDoraMetrics(), api.fetchChaosExperiments(), api.fetchProactiveInsights(),
        api.fetchTraces(), api.fetchServiceMap(), api.fetchThreatIntelFeed(), api.fetchNetworkDevices(),
        api.fetchGlobalComplianceData(),
      ]);

      const getResult = <T,>(index: number, fallback: T): T => {
        const result = results[index];
        if (result.status === 'fulfilled') {
          return result.value;
        } else {
          console.warn(`Data fetch failed for index ${index}, using fallback. Reason:`, result.reason);
          return fallback;
        }
      };

      setUsers(getResult(0, USERS_DATA));
      setRoles(getResult(1, ROLES_DATA));
      setTenants(getResult(2, TENANTS_DATA));
      setMetrics(getResult(3, [])); // No mock data for metrics yet, or use empty
      setAlerts(getResult(4, [])); // ALERTS_DATA is imported but let's be safe
      setComplianceFrameworks(getResult(5, COMPLIANCE_DATA));
      setAiSystems(getResult(6, AI_SYSTEMS_DATA));
      setAssets(getResult(7, [])); // Use only real assets from database, no mock fallback
      setPatches(getResult(8, PATCHES_DATA));
      setSecurityCases(getResult(9, []));
      setPlaybooks(getResult(10, []));
      setSecurityEvents(getResult(11, SECURITY_EVENTS_DATA));
      setCloudAccounts(getResult(12, CLOUD_ACCOUNTS_DATA));
      setCspmFindings(getResult(13, CSPM_FINDINGS_DATA));
      setNotifications(getResult(14, NOTIFICATIONS_DATA));
      setAuditLogs(getResult(15, AUDIT_LOGS_DATA));
      setIntegrations(getResult(16, INTEGRATIONS_DATA));
      setAlertRules(getResult(17, ALERT_RULES_DATA));
      setHistoricalData(getResult(18, {}));
      setAgents(getResult(19, []));
      setDatabaseSettings(getResult(20, null));
      setLlmSettings(getResult(21, null));
      setDataSources(getResult(22, DATA_SOURCES_DATA));
      setSboms(getResult(23, SBOMS_DATA));
      setSoftwareComponents(getResult(24, SOFTWARE_COMPONENTS_DATA));
      setAgentUpgradeJobs(getResult(25, AGENT_UPGRADE_JOBS_DATA));
      setPatchDeploymentJobs(getResult(26, PATCH_DEPLOYMENT_JOBS_DATA));
      setVulnerabilityScanJobs(getResult(27, VULNERABILITY_SCAN_JOBS_DATA));
      setLogs(getResult(28, LOGS_DATA));
      setUebaFindings(getResult(29, UEBA_FINDINGS_DATA));
      setModelExperiments(getResult(30, MODEL_EXPERIMENTS_DATA));
      setRegisteredModels(getResult(31, REGISTERED_MODELS_DATA));
      setAutomationPolicies(getResult(32, AUTOMATION_POLICIES_DATA));
      setSastFindings(getResult(33, SAST_FINDINGS_DATA));
      setCodeRepositories(getResult(34, CODE_REPOSITORIES_DATA));
      setApiDocs(getResult(35, []));
      setIncidentImpactGraph(getResult(36, null));
      setSensitiveDataFindings(getResult(37, SENSITIVE_DATA_FINDINGS_DATA));
      setAttackPaths(getResult(38, ATTACK_PATHS_DATA));
      setServiceTemplates(getResult(39, SERVICE_TEMPLATES_DATA));
      setProvisionedServices(getResult(40, PROVISIONED_SERVICES_DATA));
      setDoraMetrics(getResult(41, DORA_METRICS_DATA));
      setChaosExperiments(getResult(42, CHAOS_EXPERIMENTS_DATA));
      setProactiveInsights(getResult(43, PROACTIVE_INSIGHTS_DATA));
      setTraces(getResult(44, TRACES_DATA));
      setServiceMap(getResult(45, SERVICE_MAP_DATA));
      setThreatIntelFeed(getResult(27, THREAT_INTEL_FEED_DATA));
      const netDevs = getResult(28, []);
      console.log("[App] networkDevices result (index 28):", netDevs);
      setNetworkDevices(netDevs);
      setAssetComplianceData(getResult(29, ASSET_COMPLIANCE_DATA));

      // Check if any critical data failed to determine "Backend Connected" status roughly
      const criticalFailures = results.slice(0, 3).filter(r => r.status === 'rejected').length;
      if (criticalFailures > 0) {
        setIsBackendConnected(false);
        setError('Backend connection issues detected. Running in offline mode with demo data.');
      } else {
        setError(null);
      }

    } catch (err) {
      console.error("Critical error in loadAllData:", err);
      setError('Failed to load application data.');
    }
  }, []);

  // ==================== AUTHENTICATION FUNCTIONS ====================

  const handleLogin = async (email: string, password: string): Promise<boolean> => {
    console.log(`[Frontend] handleLogin called for ${email}`);
    try {
      const data = await api.login(email, password);
      console.log(`[Frontend] Login response data:`, data);

      if (data.success && data.user) {
        // Store authentication tokens
        if (data.access_token) localStorage.setItem('token', data.access_token);
        if (data.refresh_token) localStorage.setItem('refresh_token', data.refresh_token);

        setCurrentUser(data.user);
        setViewingTenantId(data.user.role === 'Super Admin' ? null : data.user.tenantId);
        setCurrentView('dashboard');

        // Load all data in background (non-blocking)
        loadAllData().catch(err => console.error('Error loading data:', err));

        return true;
      }

      console.log('[Frontend] Login success=false in response');
      return false;
    } catch (error) {
      console.error('[Frontend] Login error:', error);
      return false;
    }
  };

  const handleSignup = async (payload: { companyName: string; name: string; email: string; password: string }): Promise<boolean> => {
    try {
      const response = await fetch(`${API_BASE}/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (data.success && data.user) {
        // Store authentication tokens
        if (data.access_token) localStorage.setItem('token', data.access_token);
        if (data.refresh_token) localStorage.setItem('refresh_token', data.refresh_token);

        setCurrentUser(data.user);
        // Load all data after successful signup
        await loadAllData();
        return true;
      }

      return false;
    } catch (error) {
      console.error('Signup error:', error);
      return false;
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('refresh_token');
    setCurrentView('patchManagement');
  };

  const handleRegisterTenant = async (payload: NewTenantPayload): Promise<boolean> => {
    // For now, use the signup endpoint
    // This can be expanded if separate tenant registration is needed
    return handleSignup({
      companyName: payload.companyName,
      name: payload.name,
      email: payload.email,
      password: payload.password
    });
  };


  // Initial Data Load
  useEffect(() => {
    const restoreSession = async () => {
      const user = await api.fetchCurrentUser();
      if (user) {
        setCurrentUser(user);
        setViewingTenantId(user.role === 'Super Admin' ? null : user.tenantId);
        // Only load data AFTER session is restored
        loadAllData();
      } else {
        // If no session, we stay on login page. Do NOT load data.
        console.warn("No active session found on startup.");
      }
    };

    // Only try to restore session if we don't have a user yet
    if (!currentUser) {
      restoreSession();
    } else {
      // If we already have a user (e.g. from login), ensure data is loaded
      loadAllData();
    }
  }, [currentUser, loadAllData]);

  // Health Check & Auto-Reconnect
  useEffect(() => {
    const checkHealth = async () => {
      const isConnected = await api.checkBackendHealth();
      setIsBackendConnected(prev => {
        if (prev !== isConnected) {
          if (isConnected) {
            console.log("Backend reconnected, refreshing data...");
            loadAllData(); // Auto-refresh on reconnection
          } else {
            // Backend connection lost, mark agents as offline
            setAgents(prevAgents => prevAgents.map(a => ({ ...a, status: 'Offline' })));
          }
        }
        return isConnected;
      });
    };

    checkHealth(); // Check immediately
    const interval = setInterval(checkHealth, 5000); // Poll every 5s
    return () => clearInterval(interval);
  }, [loadAllData]);

  // Periodic Data Refresh (every 30s)
  useEffect(() => {
    if (!isBackendConnected) return;
    const interval = setInterval(() => {
      loadAllData();
    }, 30000);
    return () => clearInterval(interval);
  }, [isBackendConnected, loadAllData]);

  // Targeted Polling for Agents View (every 5s)
  useEffect(() => {
    if (currentView !== 'agents' || !isBackendConnected) return;

    // Initial fetch when entering view is covered by loadAllData or previous state
    const interval = setInterval(() => {
      console.log("Polling Agents status...");
      api.fetchAgents().then(setAgents).catch(err => console.error("Error polling agents:", err));
    }, 5000);

    return () => clearInterval(interval);
  }, [currentView, isBackendConnected]);

  // Calculate activeTenantId BEFORE using it in WebSocket useEffect
  const activeTenantId = viewingTenantId || currentUser?.tenantId;

  // WebSocket Connection Management - DISABLED (backend WebSocket not running)
  // TODO: Re-enable after fixing backend import conflicts
  /*
  use Effect(() => {
    if (currentUser && activeTenantId) {
      console.log('[App] Establishing WebSocket connection for tenant:', activeTenantId);

      // Connect to WebSocket server
      socketService.connect(activeTenantId);

      // Handler: Agent status changes
      const handleAgentStatusChange = (data: { agent_id: string; status: string; timestamp: string }) => {
        console.log('[App] Agent status updated via WebSocket:', data);
        setAgents(prev => prev.map(agent =>
          agent.id === data.agent_id
            ? { ...agent, status: data.status as any, lastSeen: data.timestamp }
            : agent
        ));
      };

      // Handler: New notifications
      const handleNotification = (notification: any) => {
        console.log('[App] New notification via WebSocket:', notification);
        setNotifications(prev => [{
          id: `notif-${Date.now()}`,
          type: notification.type || 'info',
          title: notification.title || 'Notification',
          message: notification.message,
          timestamp: notification.timestamp || new Date().toISOString(),
          read: false,
          userId: currentUser.id,
          tenantId: activeTenantId
        }, ...prev]);
      };

      // Handler: Security events
      const handleSecurityEvent = (event: any) => {
        console.log('[App] New security event via WebSocket:', event);
        setSecurityEvents(prev => [event, ...prev]);
      };

      // Handler: Compliance alerts
      const handleComplianceAlert = (alert: any) => {
        console.log('[App] Compliance alert via WebSocket:', alert);
        // Add to notifications or handle separately
        handleNotification({
          type: 'warning',
          title: 'Compliance Alert',
          message: alert.message || 'New compliance issue detected',
          ...alert
        });
      };

      // Subscribe to WebSocket events
      socketService.on('agent_status_change', handleAgentStatusChange);
      socketService.on('notification', handleNotification);
      socketService.on('security_event', handleSecurityEvent);
      socketService.on('compliance_alert', handleComplianceAlert);

      console.log('[App] WebSocket event listeners registered');

      // Cleanup on unmount or user/tenant change
      return () => {
        console.log('[App] Cleaning up WebSocket connection');
        socketService.off('agent_status_change', handleAgentStatusChange);
        socketService.off('notification', handleNotification);
        socketService.off('security_event', handleSecurityEvent);
        socketService.off('compliance_alert', handleComplianceAlert);
        socketService.disconnect();
      };
    }
  }, [currentUser, activeTenantId]);
  */

  // --- DERIVED STATE & CONTEXT ---
  const { enabledFeatures, hasPermission } = useMemo(() => {
    if (!currentUser) return { enabledFeatures: [], hasPermission: () => false };

    // FIX: Super Admin bypasses all lookups (roles, tenants) to ensure visibility
    if (currentUser.role === 'Super Admin') {
      return {
        enabledFeatures: [],
        hasPermission: (perm: any) => {
          // console.log('[App] Super Admin Access:', perm);
          return true;
        }
      };
    }

    // Use permissions from currentUser object (provided by backend during login/signup)
    let effectiveFeatures: Permission[];

    if (currentUser.permissions && Array.isArray(currentUser.permissions)) {
      // Backend included permissions in the user object - use them directly!
      effectiveFeatures = currentUser.permissions as Permission[];
    } else {
      // Fallback to role-based lookup (old method)
      const role = roles.find(r => r.name === currentUser.role);
      if (!role) return { enabledFeatures: [], hasPermission: () => false };

      // Super admin has all permissions, always.
      if (currentUser.role === 'Super Admin') {
        effectiveFeatures = role.permissions;
      } else {
        const tenant = tenants.find(t => t.id === currentUser.tenantId);
        if (!tenant) return { enabledFeatures: [], hasPermission: () => false };
        // Intersect role permissions with tenant's enabled features
        effectiveFeatures = role.permissions.filter(p => tenant.enabledFeatures.includes(p));
      }
    }

    const checkPermission = (permission: Permission): boolean => {
      // Super Admin always has permission, regardless of loaded role data
      console.log('[App] checkPermission', permission, currentUser?.role, currentUser?.role === 'Super Admin');
      if (currentUser?.role === 'Super Admin') return true;
      return effectiveFeatures.includes(permission);
    };

    return { enabledFeatures: effectiveFeatures, hasPermission: checkPermission };
  }, [currentUser, roles, tenants]);



  const tenantData = useMemo(() => {
    if (!activeTenantId || activeTenantId === 'platform-admin') {
      return {
        alerts: alerts,
        assets: assets,
        agents: agents,
        securityEvents: securityEvents,
        securityCases: securityCases,
        complianceFrameworks: complianceFrameworks,
        aiSystems: aiSystems,
        patches: patches,
        patchDeploymentJobs: patchDeploymentJobs,
        vulnerabilityScanJobs: vulnerabilityScanJobs,
        cloudAccounts: cloudAccounts,
        cspmFindings: cspmFindings,
        notifications: notifications,
        auditLogs: auditLogs,
        integrations: integrations,
        alertRules: alertRules,
        dataSources: dataSources,
        sboms: sboms,
        softwareComponents: softwareComponents,
        agentUpgradeJobs: AGENT_UPGRADE_JOBS_DATA,
        logs: logs,
        uebaFindings: uebaFindings,
        modelExperiments: modelExperiments,
        registeredModels: registeredModels,
        automationPolicies: automationPolicies,
        sastFindings: sastFindings,
        codeRepositories: codeRepositories,
        sensitiveDataFindings: sensitiveDataFindings,
        attackPaths: attackPaths,
        serviceTemplates: serviceTemplates,
        provisionedServices: provisionedServices,
        doraMetrics: doraMetrics,
        chaosExperiments: chaosExperiments,
        proactiveInsights: proactiveInsights,
        traces: traces,
        serviceMap: serviceMap,
        networkDevices: networkDevices,
        assetComplianceData: assetComplianceData,
      };
    }
    return {
      alerts: alerts.filter(a => tenants.find(t => t.id === activeTenantId)), // Simple filter for demo
      assets: assets.filter(a => a.tenantId === activeTenantId),
      agents: agents.filter(a => a.tenantId === activeTenantId),
      securityEvents: securityEvents.filter(s => s.tenantId === activeTenantId),
      securityCases: securityCases.filter(s => s.tenantId === activeTenantId),
      complianceFrameworks: complianceFrameworks, // Assuming frameworks are global
      aiSystems: aiSystems.filter(s => s.tenantId === activeTenantId),
      patches: patches.filter(p => p.affectedAssets.some(assetId => assets.find(a => a.id === assetId)?.tenantId === activeTenantId)),
      patchDeploymentJobs: patchDeploymentJobs, // Assume global for now
      vulnerabilityScanJobs: vulnerabilityScanJobs, // Assume global for now
      cloudAccounts: cloudAccounts.filter(c => c.tenantId === activeTenantId),
      cspmFindings: cspmFindings.filter(f => f.tenantId === activeTenantId),
      notifications: notifications.filter(n => tenants.find(t => t.id === activeTenantId)), // Simple filter for demo
      auditLogs: auditLogs.filter(log => {
        const detailsStr = typeof log.details === 'string' ? log.details : JSON.stringify(log.details || {});
        const userName = log.userName || '';
        return detailsStr.includes(activeTenantId) || userName.includes(tenants.find(t => t.id === activeTenantId)?.name || 'non-existent');
      }),
      integrations: integrations, // Global for demo
      alertRules: alertRules, // Global for demo
      dataSources: dataSources.filter(d => d.tenantId === activeTenantId),
      sboms: sboms,
      softwareComponents: softwareComponents,
      agentUpgradeJobs: agentUpgradeJobs,
      logs: logs,
      uebaFindings: uebaFindings,
      modelExperiments: modelExperiments,
      registeredModels: registeredModels,
      automationPolicies: automationPolicies,
      sastFindings: sastFindings,
      codeRepositories: codeRepositories,
      sensitiveDataFindings: sensitiveDataFindings.filter(f => f.tenantId === activeTenantId),
      attackPaths: attackPaths.filter(p => p.tenantId === activeTenantId),
      serviceTemplates: serviceTemplates, // global
      provisionedServices: provisionedServices, // global
      doraMetrics: doraMetrics.filter(d => d.tenantId === activeTenantId),
      chaosExperiments: chaosExperiments.filter(c => c.tenantId === activeTenantId),
      proactiveInsights: proactiveInsights, // global
      traces: traces, // global
      serviceMap: serviceMap, // global
      networkDevices: networkDevices.filter(d => d.tenantId === activeTenantId),
      assetComplianceData: assetComplianceData.filter(ac => assets.some(a => a.id === ac.assetId && a.tenantId === activeTenantId)),
    };
  }, [activeTenantId, alerts, assets, agents, securityEvents, securityCases, complianceFrameworks, aiSystems, patches, patchDeploymentJobs, vulnerabilityScanJobs, cloudAccounts, cspmFindings, notifications, auditLogs, integrations, alertRules, tenants, dataSources, sboms, softwareComponents, agentUpgradeJobs, logs, uebaFindings, modelExperiments, registeredModels, automationPolicies, sastFindings, codeRepositories, sensitiveDataFindings, attackPaths, serviceTemplates, provisionedServices, doraMetrics, chaosExperiments, proactiveInsights, traces, serviceMap, networkDevices, assetComplianceData]);


  // --- EVENT HANDLERS & API CALLS ---
  // Removed duplicate login function

  const signup = async (payload: { companyName: string; name: string; email: string; password: string }): Promise<boolean> => {
    try {
      const result = await api.signupNewUser(payload);

      if (result.success && result.user && result.tenant) {
        // Update local state
        setUsers(prev => [...prev, result.user!]);
        setTenants(prev => [...prev, result.tenant!]);
        return true;
      }

      console.error("Signup failed:", result.error);
      alert(result.error || "Signup failed. Please try again.");
      return false;
    } catch (error) {
      console.error("Signup error:", error);
      alert("An error occurred during signup. Please try again.");
      return false;
    }
  };
  // FIX: Add registerTenant function to satisfy UserContext type requirements in App.tsx
  const registerTenant = useCallback(async (payload: NewTenantPayload): Promise<boolean> => {
    const { success, newUser, newTenant } = await api.registerNewTenant(payload);
    if (success && newUser && newTenant) {
      setUsers(prev => [...prev, newUser]);
      setTenants(prev => [...prev, newTenant]);
      setCurrentUser(newUser);
      setViewingTenantId(newUser.tenantId);
      setCurrentView('dashboard');
      return true;
    }
    return false;
  }, []);

  const logout = useCallback(() => {
    // Clear user state
    setCurrentUser(null);
    setViewingTenantId(null);
    // Force page reload by assigning to href
    window.location.href = '/';
  }, []);

  const handleSetCurrentView = useCallback((view: AppView) => {
    // Super Admin can access all views without permission check
    if (currentUser?.role === 'Super Admin') {
      setCurrentView(view);
      return;
    }

    const requiredPermission = viewPermissionMap[view];
    if (hasPermission(requiredPermission)) {
      setCurrentView(view);
    } else {
      console.warn(`User does not have permission to view: ${view}`);
      // Optionally show an error message to the user
    }
  }, [hasPermission, currentUser]);

  const toggleTheme = useCallback(() => {
    setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));
  }, []);

  const handleAddNewTenant = async (name: string) => {
    const { newTenant, newAdminUser } = await api.addTenant(name);
    setTenants(prev => [...prev, newTenant]);
    setUsers(prev => [...prev, newAdminUser]);
    setIsAddTenantModalOpen(false);
  };

  const handleSaveTenantFeatures = (tenantId: string, updates: { features: Permission[], tier: SubscriptionTier }) => {
    api.updateTenantFeatures(tenantId, updates.features, updates.tier).then(updatedTenant => {
      setTenants(prev => prev.map(t => t.id === tenantId ? updatedTenant : t));
      setManagingTenant(null);
    });
  };

  // FIX: Create an adapter function to handle calls from TenantFeatureManagement which doesn't provide a tier.
  const handleTenantAdminFeatureSave = (tenantId: string, features: Permission[]) => {
    let newTier: SubscriptionTier = 'Custom';
    const sortedFeatures = [...features].sort();

    // Find if the selection matches a predefined tier
    for (const tierName of (Object.keys(SUBSCRIPTION_TIERS) as Exclude<SubscriptionTier, 'Custom'>[])) {
      const tierPermissions = [...SUBSCRIPTION_TIERS[tierName].permissions].sort();
      if (JSON.stringify(sortedFeatures) === JSON.stringify(tierPermissions)) {
        newTier = tierName;
        break;
      }
    }

    handleSaveTenantFeatures(tenantId, { features, tier: newTier });
  };

  const handleDeleteTenant = async (tenantId: string) => {
    try {
      console.log('[App] Deleting tenant:', tenantId);
      await api.deleteTenant(tenantId);

      // Only update state after successful API call
      setTenants(prev => prev.filter(t => t.id !== tenantId));
      setUsers(prev => prev.filter(u => u.tenantId !== tenantId));

      console.log('[App] Tenant deleted successfully');
      alert('Tenant deleted successfully');
    } catch (error) {
      console.error('[App] Error deleting tenant:', error);
      alert(`Failed to delete tenant: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleRegisterAgent = (data: { hostname: string, ipAddress: string, platform: AgentPlatform, version: string, assetId: string | 'new' }) => {
    if (!activeTenantId) {
      alert("Cannot register agent: No active tenant selected.");
      return;
    }
    api.registerAgent({ ...data, tenantId: activeTenantId }).then(({ newAgent, newAsset }) => {
      setAgents(prev => [...prev, newAgent]);
      if (newAsset) {
        setAssets(prev => [...prev, newAsset]);
      }
      setIsRegisterAgentModalOpen(false);
    });
  };

  const handleUpdateAgent = (agent: Agent) => {
    api.updateAgent(agent).then(updatedAgent => {
      setAgents(prev => prev.map(a => a.id === updatedAgent.id ? updatedAgent : a));
    }).catch(error => {
      console.error("Failed to update agent:", error);
    });
  };

  const handleDeleteAgent = async (agent: Agent) => {
    try {
      await api.deleteAgent(agent.id);
      setAgents(prev => prev.filter(a => a.id !== agent.id));
    } catch (error) {
      console.error("Failed to delete agent:", error);
      alert("Failed to delete agent. Please try again.");
    }
  };

  const handleRunVulnerabilityScan = async (assetId: string) => {
    await api.runVulnerabilityScan(assetId);
    // Refetch assets to get updated scan date and ensure UI waits for new data
    await api.fetchAssets().then(setAssets);
  };

  const handleScheduleUpgrade = (agentIds: string[], targetVersion: string) => {
    api.scheduleAgentUpgrade(agentIds, targetVersion).then(newJob => {
      setAgentUpgradeJobs(prev => [newJob, ...prev]);
    });
  };

  const handleSchedulePatchDeployment = async (patchIds: string[], assetIds: string[], deploymentType: 'Immediate' | 'Scheduled', scheduleTime?: string): Promise<void> => {
    const newJob = await api.schedulePatchDeployment(patchIds, assetIds, deploymentType, scheduleTime);
    setPatchDeploymentJobs(prev => [newJob, ...prev]);
    // The job simulation will eventually change patch statuses, so we refetch patches after a while
    setTimeout(() => {
      api.fetchPatches().then(setPatches);
    }, (assetIds.length * 1500) + 5000); // Wait until job simulation is likely complete
  };

  const handleScheduleVulnerabilityScan = async (assetIds: string[], scanType: 'Immediate' | 'Scheduled', scheduleTime?: string): Promise<void> => {
    const newJob = await api.scheduleVulnerabilityScan(assetIds, scanType, scheduleTime);
    setVulnerabilityScanJobs(prev => [newJob, ...prev]);
    // The job simulation will eventually update asset scan dates.
    // We can refetch assets after a reasonable delay.
    setTimeout(() => {
      api.fetchAssets().then(setAssets);
    }, (assetIds.length * 2000) + 5000); // Rough estimate
  };

  const handleUpdateUser = (userId: string, updates: { role?: string, status?: 'Active' | 'Disabled' }) => {
    api.updateUser(userId, updates).then(updatedUser => {
      setUsers(prev => prev.map(u => u.id === userId ? updatedUser : u));
    });
  };

  const handleResetPassword = async (userId: string, userName: string) => {
    if (window.confirm(`Are you sure you want to reset the password for ${userName}?`)) {
      await api.resetPassword(userId);
      alert(`A password reset link has been sent to the user's email (simulated).`);
    }
  };

  const handleAddNewUser = async (user: NewUserPayload) => {
    const allUsers = await api.addUser(user);
    setUsers(allUsers);
  };

  const handleProfileUpdate = (updates: { name: string, avatar: string }) => {
    if (currentUser) {
      api.updateUser(currentUser.id, updates).then(updatedUser => {
        setCurrentUser(updatedUser);
        setUsers(prev => prev.map(u => u.id === updatedUser.id ? updatedUser : u));
      });
    }
  };

  const handleGenerateApiKey = (name: string) => {
    if (activeTenantId && currentUser) {
      api.generateApiKey(activeTenantId, name, currentUser.id).then(keyInfo => {
        setNewlyGeneratedKey(keyInfo);
      });
    }
  };

  const handleRevokeApiKey = (keyId: string) => {
    if (activeTenantId && window.confirm("Are you sure you want to revoke this API key? This action is permanent.")) {
      api.revokeApiKey(activeTenantId, keyId).then(() => {
        api.fetchTenants().then(setTenants); // Re-fetch to update keys
      });
    }
  };

  const handleSaveRole = (role: Role) => {
    api.saveRole(role).then(savedRole => {
      setRoles(prev => {
        const exists = prev.some(r => r.id === savedRole.id);
        if (exists) return prev.map(r => r.id === savedRole.id ? savedRole : r);
        return [...prev, savedRole];
      });
    });
  };

  const handleDeleteRole = (roleId: string) => {
    api.deleteRole(roleId).then(() => {
      setRoles(prev => prev.filter(r => r.id !== roleId));
    });
  };

  const handleCaseUpdate = async (caseItem: SecurityCase): Promise<SecurityCase> => {
    const updatedCase = await api.updateSecurityCase(caseItem);
    setSecurityCases(prev => prev.map(c => c.id === updatedCase.id ? updatedCase : c));
    return updatedCase;
  };

  const handleGeneratePlaybook = async (prompt: string): Promise<void> => {
    try {
      const newPlaybook = await api.generatePlaybook(prompt);
      setPlaybooks(prev => [newPlaybook, ...prev]);
    } catch (error) {
      alert(`Failed to generate playbook: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleUpdateSystem = (system: AiSystem) => {
    api.updateAiSystem(system).then(updatedSystem => {
      setAiSystems(prev => prev.map(s => s.id === updatedSystem.id ? updatedSystem : s));
    });
  };

  const handleAddNewSystem = (data: Omit<AiSystem, 'id' | 'tenantId' | 'lastAssessmentDate' | 'fairnessMetrics' | 'impactAssessment' | 'risks' | 'documentation' | 'controls' | 'performanceData' | 'securityAlerts'>) => {
    if (!activeTenantId) return;
    api.addAiSystem(data, activeTenantId).then(newSystem => {
      setAiSystems(prev => [...prev, newSystem]);
    });
  };

  const handlePromoteModel = (modelId: string, toStage: ModelStage) => {
    api.promoteModel(modelId, toStage).then(updatedModel => {
      setRegisteredModels(prev => prev.map(m => m.id === updatedModel.id ? updatedModel : m));
    });
  };

  const handleUpdateAutomationPolicy = (policy: AutomationPolicy) => {
    api.updateAutomationPolicy(policy).then(updatedPolicy => {
      setAutomationPolicies(prev => prev.map(p => p.id === updatedPolicy.id ? updatedPolicy : p));
    });
  };

  const handleUploadSbom = async (file: File) => {
    if (!activeTenantId) return;
    const { newSbom, newComponents } = await api.uploadSbom(file);
    setSboms(prev => [newSbom, ...prev]);
    setSoftwareComponents(prev => [...prev, ...newComponents]);
  };

  const handleAnalyzeImpact = (type: 'alert' | 'case', id: string) => {
    api.fetchIncidentImpactGraph(id).then(graph => {
      setIncidentImpactGraph(graph);
      setViewingImpactFor({ type, id });
      handleSetCurrentView('incidentImpact');
    });
  };

  const handleAddNewDevice = (deviceData: Omit<NetworkDevice, 'id' | 'tenantId' | 'status' | 'lastSeen' | 'interfaces' | 'configBackups' | 'vulnerabilities'>) => {
    if (!activeTenantId) return;
    api.addNetworkDevice(deviceData, activeTenantId).then(newDevice => {
      setNetworkDevices(prev => [...prev, newDevice]);
    });
  };

  const handleAddCloudAccount = async (accountData: Omit<CloudAccount, 'id' | 'tenantId' | 'status'>) => {
    if (!activeTenantId) return;
    const newAccount = await api.addCloudAccount(accountData, activeTenantId);
    setCloudAccounts(prev => [...prev, newAccount]);
  };

  const handleExecuteCommand = (command: Command) => {
    switch (command.name) {
      case 'navigateToView':
        handleSetCurrentView(command.args.view as AppView);
        break;
      case 'applyFilter':
        const { view, filterType, value } = command.args;
        const newFilter = { type: filterType, value };
        if (view === 'agents') {
          setAgentFilters([newFilter]);
        } else if (view === 'assetManagement') {
          setAssetFilters([newFilter]);
        }
        handleSetCurrentView(view);
        break;
    }
    setIsCommandBarOpen(false);
  };

  const handleAddTask = (text: string, priority: Priority) => {
    const newTask: Task = {
      id: Date.now(),
      text,
      priority,
      completed: false
    };
    setMyTasks(prev => [...prev, newTask]);
  };

  const handleToggleTask = (id: number) => {
    setMyTasks(prev => prev.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
  };

  const handleDeleteTask = (id: number) => {
    setMyTasks(prev => prev.filter(t => t.id !== id));
  };

  const userContextValue = useMemo(() => ({
    currentUser,
    login: handleLogin,
    logout,
    signup,
    registerTenant,
    hasPermission,
    enabledFeatures,
  }), [currentUser, handleLogin, logout, signup, registerTenant, hasPermission, enabledFeatures]);

  // --- RENDER LOGIC ---
  if (error) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-100 dark:bg-gray-900">
        <div className="p-8 bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-2xl text-center">
          <AlertTriangleIcon className="mx-auto text-red-500" size={48} />
          <h2 className="mt-4 text-2xl font-bold text-gray-800 dark:text-white">Connection Error</h2>
          <p className="mt-2 text-gray-600 dark:text-gray-300 whitespace-pre-wrap">{error}</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <ThemeContext.Provider value={{ theme, toggleTheme }}>
        <UserContext.Provider value={userContextValue}>
          <LoginPage users={users} onLogin={handleLogin} onSignup={handleSignup} />
        </UserContext.Provider>
      </ThemeContext.Provider>
    );
  }

  const renderView = () => {
    if (viewingImpactFor && currentView === 'incidentImpact' && incidentImpactGraph) {
      // Pass-through to switch case
    }

    switch (currentView) {
      case 'dashboard': return <Dashboard metrics={metrics} alerts={tenantData.alerts} complianceFrameworks={tenantData.complianceFrameworks} aiSystems={tenantData.aiSystems} agents={tenantData.agents} currentUser={currentUser} setCurrentView={handleSetCurrentView} />;
      case 'cxoDashboard': return <CXODashboard complianceFrameworks={tenantData.complianceFrameworks} securityCases={tenantData.securityCases} assets={tenantData.assets} cspmFindings={tenantData.cspmFindings} metrics={metrics} doraMetrics={tenantData.doraMetrics} aiSystems={tenantData.aiSystems} users={users} cloudAccounts={tenantData.cloudAccounts} tenants={tenants.filter(t => t.id !== 'platform-admin').map(t => ({ id: t.id, name: t.name }))} />;
      case 'reporting': return <ReportingDashboard historicalData={historicalData} assets={tenantData.assets} />;
      case 'agents': return <AgentsDashboard
        agents={tenantData.agents}
        assets={tenantData.assets}
        registrationKey={tenants.find(t => t.id === activeTenantId)?.registrationKey || null}
        onRegisterAgent={() => setIsRegisterAgentModalOpen(true)}
        onUpdateAgent={handleUpdateAgent}
        agentUpgradeJobs={tenantData.agentUpgradeJobs}
        onScheduleUpgrade={handleScheduleUpgrade}
        filters={agentFilters}
        onClearFilters={() => setAgentFilters([])}
        logs={tenantData.logs}
        tenants={tenants.filter(t => t.id !== 'platform-admin')}
        onSelectTenant={(id) => setViewingTenantId(id)}
        onDeleteAgent={handleDeleteAgent}
      />;
      case 'assetManagement': return <AssetManagementDashboard assets={tenantData.assets} patches={tenantData.patches} onRunVulnerabilityScan={handleRunVulnerabilityScan} filters={assetFilters} onClearFilters={() => setAssetFilters([])} vulnerabilityScanJobs={tenantData.vulnerabilityScanJobs} onScheduleVulnerabilityScan={handleScheduleVulnerabilityScan} />;
      case 'softwareUpdates': return <SoftwareUpdateManagement assets={tenantData.assets} />;
      case 'patchManagement': return <PatchManagementDashboard patches={tenantData.patches} assets={tenantData.assets} patchDeploymentJobs={tenantData.patchDeploymentJobs} onSchedulePatchDeployment={handleSchedulePatchDeployment} vulnerabilityScanJobs={tenantData.vulnerabilityScanJobs} onScheduleVulnerabilityScan={handleScheduleVulnerabilityScan} />;
      case 'vulnerabilityManagement': return <VulnerabilityManagement />;
      case 'cloudSecurity': return <CloudSecurityDashboard cloudAccounts={tenantData.cloudAccounts} findings={tenantData.cspmFindings} onAddAccount={handleAddCloudAccount} />;
      case 'security': return <SecurityDashboard securityCases={tenantData.securityCases} playbooks={playbooks} securityEvents={tenantData.securityEvents} users={users} onCaseUpdate={handleCaseUpdate} onGeneratePlaybook={handleGeneratePlaybook} onAnalyzeImpact={handleAnalyzeImpact} threatIntelFeed={threatIntelFeed} />;
      case 'compliance': return <ComplianceDashboard complianceFrameworks={tenantData.complianceFrameworks} assets={tenantData.assets} assetComplianceData={tenantData.assetComplianceData || []} />;
      case 'aiGovernance': return <AIGovernanceDashboard aiSystems={tenantData.aiSystems} users={users} onUpdateSystem={handleUpdateSystem} onAddNewSystem={handleAddNewSystem} registeredModels={tenantData.registeredModels} modelExperiments={tenantData.modelExperiments} onPromoteModel={handlePromoteModel} />;
      case 'finops': return <FinOpsBillingPage tenants={tenants.filter(t => t.id !== 'platform-admin')} isSuperAdminView={currentUser.role === 'Super Admin'} />;
      case 'auditLog': return <AuditLogDashboard logs={tenantData.auditLogs} />;
      case 'settings': return <SettingsDashboard integrations={tenantData.integrations} alertRules={tenantData.alertRules} roles={roles} users={users.filter(u => activeTenantId ? u.tenantId === activeTenantId : true)} apiKeys={tenants.find(t => t.id === activeTenantId)?.apiKeys || []} newlyGeneratedKey={newlyGeneratedKey} onAcknowledgeNewKey={() => setNewlyGeneratedKey(null)} onGenerateApiKey={handleGenerateApiKey} onRevokeApiKey={handleRevokeApiKey} onSaveAlertRule={(rule) => api.saveAlertRule(rule).then(saved => setAlertRules(prev => prev.map(r => r.id === saved.id ? saved : r)))} onDeleteAlertRule={(id) => api.deleteAlertRule(id).then(() => setAlertRules(prev => prev.filter(r => r.id !== id)))} onSaveIntegration={(int) => api.saveIntegration(int).then(saved => setIntegrations(prev => prev.map(i => i.id === saved.id ? saved : i)))} onToggleIntegration={(id) => { const int = integrations.find(i => i.id === id); if (int) api.saveIntegration({ ...int, isEnabled: !int.isEnabled }).then(saved => setIntegrations(prev => prev.map(i => i.id === saved.id ? saved : i))) }} onSaveRole={handleSaveRole} onDeleteRole={handleDeleteRole} tenants={tenants} onAddNewUser={handleAddNewUser} onUpdateUser={handleUpdateUser} onResetPassword={handleResetPassword} databaseSettings={databaseSettings} llmSettings={llmSettings} onSaveInfrastructure={(updates) => api.saveInfrastructure(updates).then(res => { if (res.db) setDatabaseSettings(res.db); if (res.llm) setLlmSettings(res.llm); })} dataSources={tenantData.dataSources} onSaveDataSource={(source) => api.saveDataSource({ ...source, tenantId: activeTenantId! }).then(saved => { setDataSources(prev => { const exists = prev.some(s => s.id === saved.id); if (exists) return prev.map(s => s.id === saved.id ? saved : s); return [...prev, saved]; }) })} onDeleteDataSource={(id) => api.deleteDataSource(id).then(() => setDataSources(prev => prev.filter(s => s.id !== id)))} onTestDataSource={(id) => api.testDataSourceConnection(dataSources.find(ds => ds.id === id)!).then(() => api.fetchDataSources().then(setDataSources))} onSaveTenantFeatures={handleTenantAdminFeatureSave} />;
      case 'tenantManagement': return <TenantManagementDashboard tenants={tenants.filter(t => t.id !== 'platform-admin')} onAddNewTenant={() => setIsAddTenantModalOpen(true)} onViewTenant={(id) => { setViewingTenantId(id); setCurrentView('agents'); }} onManageTenant={(t) => setManagingTenant(tenants.find(T => T.id === t.id) || null)} onDeleteTenant={handleDeleteTenant} assets={assets} aiSystems={aiSystems} securityEvents={securityEvents} />;
      case 'logExplorer': return <LogExplorerDashboard logs={tenantData.logs} />;
      case 'threatHunting': return <ThreatHuntingDashboard findings={tenantData.uebaFindings} auditLogs={auditLogs} users={users} />;
      case 'incidentImpact': return <IncidentImpactDashboard graph={incidentImpactGraph!} context={viewingImpactFor} alerts={tenantData.alerts} cases={tenantData.securityCases} onAnalyze={handleAnalyzeImpact} />;
      case 'playbooks': return <PlaybookBuilder />;
      case 'threatIntelligence': return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Threat Intelligence</h1>
          </div>
          <ThreatIntelFeed feed={threatIntelFeed} onViewReport={setThreatIntelModalResult} />
          <ThreatIntelModal
            isOpen={!!threatIntelModalResult}
            onClose={() => setThreatIntelModalResult(null)}
            result={threatIntelModalResult}
          />
        </div>
      );
      case 'profile': return <UserProfilePage onProfileUpdate={handleProfileUpdate} />;
      case 'automation': return <AutomationPoliciesDashboard policies={tenantData.automationPolicies} onUpdatePolicy={handleUpdateAutomationPolicy} />;
      case 'devsecops': return <DevSecOpsDashboard sboms={tenantData.sboms} softwareComponents={tenantData.softwareComponents} onUploadSbom={handleUploadSbom} sastFindings={tenantData.sastFindings} repositories={tenantData.codeRepositories} initialTab="sast" />;
      case 'sbom': return <DevSecOpsDashboard sboms={tenantData.sboms} softwareComponents={tenantData.softwareComponents} onUploadSbom={handleUploadSbom} sastFindings={tenantData.sastFindings} repositories={tenantData.codeRepositories} initialTab="sbom" />;
      case 'developer_hub': return <DeveloperHubDashboard endpoints={apiDocs} />;
      case 'proactiveInsights': return <ProactiveInsightsDashboard insights={tenantData.proactiveInsights} />;
      case 'distributedTracing': return <DistributedTracingDashboard traces={tenantData.traces} serviceMap={tenantData.serviceMap} />;
      case 'dataSecurity': return <DataSecurityDashboard findings={tenantData.sensitiveDataFindings} />;
      case 'attackPath': return <AttackPathDashboard attackPaths={tenantData.attackPaths} />;
      case 'serviceCatalog':
        return <ServiceCatalogDashboard templates={SERVICE_TEMPLATES_DATA} provisionedServices={PROVISIONED_SERVICES_DATA} />;
      case 'servicePricing':
        return <ServicePricingPage />;
      case 'doraMetrics': return <DoraMetricsDashboard metrics={tenantData.doraMetrics} />;
      case 'chaosEngineering': return <ChaosEngineeringDashboard experiments={tenantData.chaosExperiments} />;
      case 'networkObservability': console.log("[App] Rendering NetworkObservability with:", tenantData.networkDevices); return <NetworkObservabilityDashboard networkDevices={tenantData.networkDevices} onAddDevice={handleAddNewDevice} onRefresh={loadAllData} />;
      case 'tasks': return (
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-6">My Tasks</h2>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
            <TaskForm onAdd={handleAddTask} />
            <TaskList tasks={myTasks} onToggle={handleToggleTask} onDelete={handleDeleteTask} />
          </div>
        </div>
      );
      // 2030 Industry Features
      case 'webhooks': return <WebhookManagement />;
      case 'sustainability': return <SustainabilityDashboard />;
      case 'zeroTrustQuantum': return <ZeroTrustQuantumDashboard />;
      case 'unifiedOps':
      case 'futureOps':
        return <UnifiedFutureOpsDashboard />;
      case 'swarm':
        return <SwarmDashboard />;
      case 'jobs': return <JobsDashboard />;
      case 'llmops': return <LLMOpsDashboard />;
      case 'softwareDeployment': return <SoftwareDeployment />;
      case 'securitySimulation': return <SecuritySimulation />;
      case 'persistence':
      case 'persistenceDetection': return <PersistenceDashboard />;
      case 'approvalWorkflows': return <MultiStepApprovalDashboard />;
      case 'advancedBi':
      case 'biDashboard': return <AdvancedBiDashboard tenantId={activeTenantId || undefined} />;
      case 'systemHealth': return <ApiStatusDashboard />;
      case 'securityAudit': return <SecurityAuditDashboard />;
      default: return <Dashboard metrics={metrics} alerts={tenantData.alerts} complianceFrameworks={tenantData.complianceFrameworks} aiSystems={tenantData.aiSystems} currentUser={currentUser} setCurrentView={handleSetCurrentView} />;
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <UserContext.Provider value={{
        currentUser,
        login: handleLogin,
        signup,
        logout,
        registerTenant,
        enabledFeatures,
        hasPermission
      }}>
        <div className={`flex h-screen bg-gray-100 dark:bg-gray-900 font-sans transition-colors duration-200 ${theme}`}>
          {!isBackendConnected && (
            <div className="fixed top-0 left-0 right-0 z-[60] bg-red-600 text-white px-4 py-2 text-center text-sm font-medium flex items-center justify-center shadow-lg animate-pulse">
              <AlertTriangleIcon size={18} className="mr-2" />
              <span>Backend connection lost. Displaying cached data. Attempting to reconnect...</span>
            </div>
          )}
          <Sidebar
            isOpen={isSidebarOpen}
            currentView={currentView}
            setCurrentView={handleSetCurrentView}
            isViewingTenant={!!viewingTenantId}
            onBackToTenants={() => setViewingTenantId(null)}
          />
          <div className="flex-1 flex flex-col overflow-hidden">
            <Header
              allUsers={users}
              notifications={tenantData.notifications}
              onNotificationClick={(n) => {
                handleSetCurrentView(n.linkTo);
                api.markNotificationAsRead(n.id).then(() => api.fetchNotifications().then(setNotifications));
              }}
              onMarkAllAsRead={() => {
                const unreadIds = tenantData.notifications.filter(n => !n.isRead).map(n => n.id);
                api.markAllNotificationsAsRead(unreadIds).then(() => api.fetchNotifications().then(setNotifications));
              }}
              onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
              onOpenCommandBar={() => setIsCommandBarOpen(true)}
              setCurrentView={handleSetCurrentView}
            />
            <main className="flex-1 overflow-x-hidden overflow-y-auto p-4 md:p-6">
              {renderView()}
            </main>
          </div>
        </div>
        <ChatFab onClick={() => setIsChatOpen(true)} />

        {/* Sidebar Items are in Sidebar.tsx */}


        <AddNewTenantModal isOpen={isAddTenantModalOpen} onClose={() => setIsAddTenantModalOpen(false)} onSave={handleAddNewTenant} />
        {managingTenant && (
          <ManageTenantModal
            isOpen={!!managingTenant}
            onClose={() => setManagingTenant(null)}
            tenant={managingTenant}
            onSave={handleSaveTenantFeatures}
            onDelete={handleDeleteTenant}
          />
        )}
        <RegisterAgentModal
          isOpen={isRegisterAgentModalOpen}
          onClose={() => setIsRegisterAgentModalOpen(false)}
          onSave={handleRegisterAgent}
          assets={tenantData.assets}
        />
        <ChatAssistant
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          context={{ currentView }}
        />
        <AICommandBar
          isOpen={isCommandBarOpen}
          onClose={() => setIsCommandBarOpen(false)}
          onExecuteCommand={handleExecuteCommand}
        />
      </UserContext.Provider>
    </ThemeContext.Provider>
  );
};

export default App;
