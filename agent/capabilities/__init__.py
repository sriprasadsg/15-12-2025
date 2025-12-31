"""
Agent Capabilities Module
"""
from .base import BaseCapability
from .metrics import MetricsCapability
from .logs import LogsCapability
from .fim import FIMCapability
from .real_scan import RealVulnerabilityScanningCapability as VulnerabilityScanningCapability
from .compliance import ComplianceEnforcementCapability
from .runtime_security import RuntimeSecurityCapability
from .predictive_health import PredictiveHealthCapability
from .ueba import UEBACapability
from .sbom import SBOMAnalysisCapability
from .ebpf import eBPFTracingCapability
from .system_patching import SystemPatchingCapability
from .software_management import SoftwareManagementCapability
from .remote_access import RemoteAccessCapability
from .network_discovery import NetworkDiscoveryCapability
from .update_capability import AgentUpdateCapability
from .patch_installer import PatchInstallerCapability
from .process_injection_simulation import ProcessInjectionSimulationCapability
from .persistence_detection import PersistenceDetectionCapability

__all__ = [
    'BaseCapability',
    'MetricsCapability',
    'LogsCapability',
    'FIMCapability',
    'VulnerabilityScanningCapability',
    'ComplianceEnforcementCapability',
    'RuntimeSecurityCapability',
    'PredictiveHealthCapability',
    'UEBACapability',
    'SBOMAnalysisCapability',
    'eBPFTracingCapability',
    'SystemPatchingCapability',
    'SoftwareManagementCapability',
    'RemoteAccessCapability',
    'AgentUpdateCapability',
    'PatchInstallerCapability',
    'ProcessInjectionSimulationCapability',
    'PersistenceDetectionCapability'
]

# Capability registry mapping IDs to classes
CAPABILITY_REGISTRY = {
    'metrics_collection': MetricsCapability,
    'log_collection': LogsCapability,
    'fim': FIMCapability,
    'vulnerability_scanning': VulnerabilityScanningCapability,
    'compliance_enforcement': ComplianceEnforcementCapability,
   'runtime_security': RuntimeSecurityCapability,
    'predictive_health': PredictiveHealthCapability,
    'ueba': UEBACapability,
    'sbom_analysis': SBOMAnalysisCapability,
    'ebpf_tracing': eBPFTracingCapability,
    'system_patching': SystemPatchingCapability,
    'software_management': SoftwareManagementCapability,
    'remote_access': RemoteAccessCapability,
    'network_discovery': NetworkDiscoveryCapability,
    'agent_update': AgentUpdateCapability,
    'patch_installer': PatchInstallerCapability,
    'process_injection_simulation': ProcessInjectionSimulationCapability,
    'persistence_detection': PersistenceDetectionCapability
}

