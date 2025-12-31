"""
Server-Side Network Discovery
Scans the local network where the server is running to identify active devices.
"""
import socket
import threading
import time
from typing import Dict, Any, List
import logging
import platform
import subprocess
import re
from datetime import datetime

# Optional Scapy import
SCAPY_AVAILABLE = False
ARP = Ether = srp = ICMP = IP = sr1 = None

try:
    # Force disable Scapy for now due to Windows interface issues
    # from scapy.all import ARP as _ARP, Ether as _Ether, srp as _srp, ICMP as _ICMP, IP as _IP, sr1 as _sr1
    # ARP, Ether, srp, ICMP, IP, sr1 = _ARP, _Ether, _srp, _ICMP, _IP, _sr1
    # SCAPY_AVAILABLE = True
    raise ImportError("Scapy disabled intentionally")
except (ImportError, Exception):
    logging.warning("Scapy not available on server or disabled. Falling back to ping sweep.")
    SCAPY_AVAILABLE = False


class ServerDiscovery:
    
    @staticmethod
    def start_scan(subnet: str = None) -> List[Dict[str, Any]]:
        """
        Perform a network scan from the server.
        """
        if not subnet:
            subnet = ServerDiscovery._get_local_subnet()
            
        logging.info(f"Starting server-side network scan on {subnet}...")
        results = []

        if SCAPY_AVAILABLE:
            try:
                results = ServerDiscovery._scan_arp(subnet)
                if not results:
                     logging.warning("ARP scan returned no results. Trying Ping Sweep...")
                     results = ServerDiscovery._scan_ping_sweep(subnet)
            except Exception as e:
                logging.error(f"ARP scan failed: {e}")
                results = ServerDiscovery._scan_ping_sweep(subnet)
        else:
            results = ServerDiscovery._scan_ping_sweep(subnet)

        return results

    @staticmethod
    def _get_local_subnet() -> str:
        """Get local IP and assume /24 subnet"""
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            s.connect(("8.8.8.8", 80))
            local_ip = s.getsockname()[0]
            logging.info(f"Detected local IP: {local_ip}")
            s.close()
            # Assume /24
            base_ip = ".".join(local_ip.split(".")[:3]) + ".0/24"
            return base_ip
        except Exception:
            return "192.168.1.0/24"

    @staticmethod
    def _scan_arp(subnet: str) -> List[Dict[str, Any]]:
        """
        Use Scapy to send ARP requests.
        """
        devices = []
        try:
            # Create ARP request packet
            arp_req = ARP(pdst=subnet)
            ether = Ether(dst="ff:ff:ff:ff:ff:ff")
            packet = ether/arp_req

            # Send and receive
            result = srp(packet, timeout=2, verbose=0)[0]

            for sent, received in result:
                devices.append({
                    "ip": received.psrc,
                    "mac": received.hwsrc,
                    "hostname": ServerDiscovery._resolve_hostname(received.psrc),
                    "status": "Up",
                    "device_type": ServerDiscovery._guess_device_type(received.psrc),
                    "lastSeen": datetime.utcnow().isoformat()
                })
        except Exception as e:
            logging.error(f"ARP scan failed: {e}")
        
        return devices

    @staticmethod
    def _scan_ping_sweep(subnet: str) -> List[Dict[str, Any]]:
        """
        Multi-threaded ping sweep.
        """
        devices = []
        threads = []
        
        # Extract base IP
        match = re.match(r"(\d+\.\d+\.\d+)\.", subnet)
        if not match:
            return []
        
        base_ip = match.group(1)
        
        def ping_ip(ip):
            if ServerDiscovery._ping(ip):
                devices.append({
                    "ip": ip,
                    "hostname": ServerDiscovery._resolve_hostname(ip),
                    "mac": "Unknown",
                    "status": "Up",
                    "device_type": ServerDiscovery._guess_device_type(ip),
                    "lastSeen": datetime.utcnow().isoformat()
                })

        # Scan full /24 subnet
        # In production this should be configurable
        scan_range = 255
        logging.info(f"Scanning first {scan_range} IPs of {subnet}...")
        
        for i in range(1, scan_range + 1):
            ip = f"{base_ip}.{i}"
            t = threading.Thread(target=ping_ip, args=(ip,))
            t.start()
            threads.append(t)
            
            if len(threads) >= 50:
                for thread in threads:
                    thread.join()
                threads = []
        
        for thread in threads:
            thread.join()
            
        return devices

    @staticmethod
    def _ping(ip: str) -> bool:
        param = "-n" if platform.system().lower() == "windows" else "-c"
        command = ["ping", param, "1", "-w", "500", ip]
        try:
            return subprocess.call(command, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) == 0
        except:
            return False

    @staticmethod
    def _resolve_hostname(ip: str) -> str:
        try:
            return socket.gethostbyaddr(ip)[0]
        except socket.herror:
            return ip

    @staticmethod
    def _guess_device_type(ip: str) -> str:
        common_ports = {
            80: "Web Server",
            443: "Web Server",
            22: "Linux/Switch",
            3389: "Windows",
            631: "Printer"
        }
        
        for port, type_guess in common_ports.items():
            if ServerDiscovery._check_port(ip, port):
                return type_guess
        
        return "Unknown"

    @staticmethod
    def _check_port(ip: str, port: int) -> bool:
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.settimeout(0.5)
        try:
            s.connect((ip, port))
            s.close()
            return True
        except:
            return False
