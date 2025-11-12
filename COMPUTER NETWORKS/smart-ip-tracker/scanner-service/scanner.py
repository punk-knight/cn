import ipaddress
import socket
import requests
from ping_service import ping_ip, ping_sweep
from collections import defaultdict
from typing import List, Dict, Any, Optional, Union

try:
    from scapy.all import ARP, Ether, srp  # type: ignore
    SCAPY_AVAILABLE = True
except ImportError:
    SCAPY_AVAILABLE = False
    print("Warning: Scapy not available. ARP scanning will be limited.")
    # Define dummy classes for type checking
    ARP = None  # type: ignore
    Ether = None  # type: ignore
    srp = None  # type: ignore

class NetworkScanner:
    def __init__(self):
        self.results = []
    
    def generate_ip_list(self, subnet_cidr=None, range_start=None, range_end=None):
        """Generate list of IPs from CIDR or range"""
        ip_list = []
        
        try:
            if subnet_cidr:
                network = ipaddress.ip_network(subnet_cidr, strict=False)
                ip_list = [str(ip) for ip in network.hosts()]
            
            elif range_start and range_end:
                start_ip = ipaddress.ip_address(range_start)
                end_ip = ipaddress.ip_address(range_end)
                
                # Ensure both IPs are same version (IPv4 or IPv6)
                if start_ip.version != end_ip.version:
                    print("Error: IP addresses must be same version (IPv4 or IPv6)")
                    return []
                
                current_ip = start_ip
                # Use int comparison to avoid type issues
                while int(current_ip) <= int(end_ip):
                    ip_list.append(str(current_ip))
                    current_ip = ipaddress.ip_address(int(current_ip) + 1)
            
            return ip_list
        
        except Exception as e:
            print(f"Error generating IP list: {str(e)}")
            return []
    
    def get_hostname(self, ip_address):
        """Get hostname for IP address"""
        try:
            hostname = socket.gethostbyaddr(ip_address)[0]
            return hostname
        except:
            return None
    
    def arp_scan(self, subnet: str, interface: Optional[str] = None) -> List[Dict[str, Any]]:
        """
        Perform ARP scan to discover devices on local network
        """
        if not SCAPY_AVAILABLE or ARP is None or Ether is None or srp is None:
            print("Scapy is not available for ARP scanning")
            return []
        
        try:
            # Create ARP request
            arp_request = ARP(pdst=subnet)
            ether_frame = Ether(dst="ff:ff:ff:ff:ff:ff")
            packet = ether_frame/arp_request
            
            # Send packet and receive response
            result = srp(packet, timeout=3, verbose=0, iface=interface)[0]
            
            devices = []
            for sent, received in result:
                devices.append({
                    'ip_address': received.psrc,
                    'mac_address': received.hwsrc,
                    'is_alive': True,
                    'hostname': self.get_hostname(received.psrc)
                })
            
            return devices
        
        except Exception as e:
            print(f"Error in ARP scan: {str(e)}")
            return []
    
    def scan_network(self, subnet_cidr, range_start, range_end, scan_type, job_id, backend_url):
        """
        Main network scanning function
        """
        try:
            print(f"Starting {scan_type} scan for job {job_id}")
            
            # Generate IP list
            ip_list = self.generate_ip_list(subnet_cidr, range_start, range_end)
            
            if not ip_list:
                print("No IPs to scan")
                return
            
            print(f"Scanning {len(ip_list)} IP addresses...")
            
            results = []
            
            if scan_type == 'arp' and SCAPY_AVAILABLE:
                # Use ARP scan
                if subnet_cidr:
                    results = self.arp_scan(subnet_cidr)
            else:
                # Use ping sweep
                ping_results = ping_sweep(ip_list)
                
                for result in ping_results:
                    if result['is_alive']:
                        hostname = self.get_hostname(result['ip_address'])
                        results.append({
                            'ip_address': result['ip_address'],
                            'mac_address': None,  # Cannot get MAC from ping
                            'is_alive': True,
                            'hostname': hostname,
                            'response_time': result['response_time']
                        })
            
            # Count devices found
            devices_found = len([r for r in results if r.get('is_alive')])
            
            # Detect conflicts
            conflicts_found = self.detect_conflicts_in_results(results)
            
            print(f"Scan complete: {devices_found} devices found, {conflicts_found} conflicts detected")
            
            # Send results to backend
            self.send_results_to_backend(
                backend_url,
                job_id,
                results,
                devices_found,
                conflicts_found
            )
        
        except Exception as e:
            print(f"Error during network scan: {str(e)}")
    
    def detect_conflicts_in_results(self, results):
        """Detect IP conflicts in scan results"""
        mac_to_ips = defaultdict(list)
        
        for result in results:
            if result.get('mac_address') and result.get('is_alive'):
                mac_to_ips[result['mac_address']].append(result['ip_address'])
        
        conflicts = 0
        for mac, ips in mac_to_ips.items():
            if len(ips) > 1:
                conflicts += len(ips)
                print(f"Conflict detected: MAC {mac} has multiple IPs: {ips}")
        
        return conflicts
    
    def detect_conflicts(self, ip_list: List[str]) -> List[Dict[str, Any]]:
        """Detect IP conflicts by scanning given IPs"""
        conflicts = []
        mac_to_ips: Dict[str, List[str]] = defaultdict(list)
        
        if not SCAPY_AVAILABLE or ARP is None or Ether is None or srp is None:
            print("Scapy is not available for conflict detection")
            return conflicts
        
        try:
            for ip in ip_list:
                # Perform ARP request
                arp_request = ARP(pdst=ip)
                ether_frame = Ether(dst="ff:ff:ff:ff:ff:ff")
                packet = ether_frame/arp_request
                
                result = srp(packet, timeout=1, verbose=0)[0]
                
                for sent, received in result:
                    mac_to_ips[received.hwsrc].append(received.psrc)
            
            # Find conflicts (same MAC, multiple IPs)
            for mac, ips in mac_to_ips.items():
                if len(ips) > 1:
                    conflicts.append({
                        'mac_address': mac,
                        'ip_addresses': ips,
                        'type': 'duplicate_mac'
                    })
        
        except Exception as e:
            print(f"Error detecting conflicts: {str(e)}")
        
        return conflicts
    
    def send_results_to_backend(self, backend_url, job_id, results, devices_found, conflicts_found):
        """Send scan results to backend API"""
        try:
            payload = {
                'job_id': job_id,
                'results': results,
                'devices_found': devices_found,
                'conflicts_found': conflicts_found
            }
            
            response = requests.post(
                f"{backend_url}/api/scan/result",
                json=payload,
                timeout=30
            )
            
            if response.status_code == 200:
                print(f"Results sent successfully for job {job_id}")
            else:
                print(f"Failed to send results: {response.status_code}")
        
        except Exception as e:
            print(f"Error sending results to backend: {str(e)}")
