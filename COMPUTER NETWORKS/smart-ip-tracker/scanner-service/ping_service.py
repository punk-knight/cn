import subprocess
import platform
import re
import time

def ping_ip(ip_address, timeout=2):
    """
    Ping a single IP address and return status
    """
    try:
        # Determine OS and set ping parameters
        param = '-n' if platform.system().lower() == 'windows' else '-c'
        timeout_param = '-w' if platform.system().lower() == 'windows' else '-W'
        
        # Build ping command
        command = ['ping', param, '1', timeout_param, str(timeout * 1000 if platform.system().lower() == 'windows' else timeout), ip_address]
        
        # Execute ping
        start_time = time.time()
        result = subprocess.run(
            command,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=timeout + 1,
            text=True
        )
        end_time = time.time()
        
        # Check if ping was successful
        is_alive = result.returncode == 0
        
        # Extract response time
        response_time = None
        if is_alive:
            output = result.stdout
            # Parse response time from ping output
            if platform.system().lower() == 'windows':
                match = re.search(r'time[=<](\d+)ms', output)
            else:
                match = re.search(r'time=([\d.]+)\s*ms', output)
            
            if match:
                response_time = float(match.group(1))
            else:
                response_time = round((end_time - start_time) * 1000, 2)
        
        return {
            'is_alive': is_alive,
            'response_time': response_time
        }
    
    except subprocess.TimeoutExpired:
        return {
            'is_alive': False,
            'response_time': None
        }
    except Exception as e:
        print(f"Error pinging {ip_address}: {str(e)}")
        return {
            'is_alive': False,
            'response_time': None
        }

def ping_sweep(ip_list, max_threads=50):
    """
    Perform ping sweep on multiple IPs concurrently
    """
    import concurrent.futures
    
    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=max_threads) as executor:
        future_to_ip = {executor.submit(ping_ip, ip): ip for ip in ip_list}
        
        for future in concurrent.futures.as_completed(future_to_ip):
            ip = future_to_ip[future]
            try:
                ping_result = future.result()
                results.append({
                    'ip_address': ip,
                    'is_alive': ping_result['is_alive'],
                    'response_time': ping_result['response_time']
                })
            except Exception as exc:
                print(f'{ip} generated an exception: {exc}')
                results.append({
                    'ip_address': ip,
                    'is_alive': False,
                    'response_time': None
                })
    
    return results
