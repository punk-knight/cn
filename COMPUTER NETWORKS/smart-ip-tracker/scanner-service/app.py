from flask import Flask, request, jsonify
from flask_cors import CORS
import threading
import os
from dotenv import load_dotenv
from scanner import NetworkScanner
from ping_service import ping_ip

load_dotenv()

app = Flask(__name__)
CORS(app)

scanner = NetworkScanner()

# Backend API URL
BACKEND_URL = os.getenv('BACKEND_URL', 'http://localhost:5000')

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'success': True,
        'message': 'Scanner service is running',
        'version': '1.0.0'
    })

@app.route('/ping', methods=['POST'])
def ping():
    """Ping a single IP address"""
    try:
        data = request.get_json()
        if not data:
            return jsonify({
                'success': False,
                'message': 'Invalid JSON data'
            }), 400
        
        ip_address = data.get('ip_address')
        
        if not ip_address:
            return jsonify({
                'success': False,
                'message': 'IP address is required'
            }), 400
        
        result = ping_ip(ip_address)
        
        return jsonify({
            'success': True,
            'ip_address': ip_address,
            'is_alive': result['is_alive'],
            'response_time': result['response_time']
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500

@app.route('/scan', methods=['POST'])
def scan_subnet():
    """Scan a subnet for active devices"""
    try:
        data = request.get_json()
        if not data:
            return jsonify({
                'success': False,
                'message': 'Invalid JSON data'
            }), 400
        
        subnet_cidr = data.get('subnet_cidr')
        range_start = data.get('range_start')
        range_end = data.get('range_end')
        scan_type = data.get('scan_type', 'ping')
        job_id = data.get('job_id')
        
        if not subnet_cidr and not (range_start and range_end):
            return jsonify({
                'success': False,
                'message': 'Subnet CIDR or IP range is required'
            }), 400
        
        # Start scan in background thread
        scan_thread = threading.Thread(
            target=scanner.scan_network,
            args=(subnet_cidr, range_start, range_end, scan_type, job_id, BACKEND_URL)
        )
        scan_thread.daemon = True
        scan_thread.start()
        
        return jsonify({
            'success': True,
            'message': 'Scan started',
            'job_id': job_id,
            'scan_type': scan_type
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500

@app.route('/arp-scan', methods=['POST'])
def arp_scan():
    """Perform ARP scan on local network"""
    try:
        data = request.get_json()
        if not data:
            return jsonify({
                'success': False,
                'message': 'Invalid JSON data'
            }), 400
        
        interface = data.get('interface', None)
        subnet = data.get('subnet')
        
        if not subnet:
            return jsonify({
                'success': False,
                'message': 'Subnet is required'
            }), 400
        
        devices = scanner.arp_scan(subnet, interface)
        
        return jsonify({
            'success': True,
            'devices': devices,
            'count': len(devices)
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500

@app.route('/detect-conflicts', methods=['POST'])
def detect_conflicts():
    """Detect IP conflicts in network"""
    try:
        data = request.get_json()
        if not data:
            return jsonify({
                'success': False,
                'message': 'Invalid JSON data'
            }), 400
        
        ip_list = data.get('ip_list', [])
        
        conflicts = scanner.detect_conflicts(ip_list)
        
        return jsonify({
            'success': True,
            'conflicts': conflicts,
            'count': len(conflicts)
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500

if __name__ == '__main__':
    port = int(os.getenv('PORT', 8000))
    app.run(
        host='0.0.0.0',
        port=port,
        debug=os.getenv('FLASK_ENV') == 'development'
    )
