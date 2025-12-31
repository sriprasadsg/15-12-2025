import urllib.request
import json

try:
    with urllib.request.urlopen("http://localhost:5000/api/agents") as response:
        data = json.loads(response.read().decode())
        print(f"Total Agents: {len(data)}")
        for agent in data:
            print(f"\nAgent: {agent.get('hostname')}")
            meta = agent.get('meta', {})
            patching = meta.get('system_patching', {})
            bios = patching.get('bios_info', {})
            uptime = patching.get('uptime', {})
            updates = patching.get('pending_updates', [])
            
            print(f"   BIOS Version: {bios.get('version', 'N/A')}")
            print(f"   BIOS Date:    {bios.get('release_date', 'N/A')}")
            print(f"   Manufacturer: {bios.get('manufacturer', 'N/A')}")
            print(f"   Boot Time:    {uptime.get('boot_time', 'N/A')}")
            print(f"   Pending Upd:  {len(updates)}")
            print("-" * 30)
except Exception as e:
    print(f"Error fetching API: {e}")
