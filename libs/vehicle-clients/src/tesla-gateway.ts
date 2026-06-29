// Tesla Gateway / Powerwall local HTTP API client.
// Community-documented: https://github.com/vloschiavo/powerwall2
// Gateway uses a self-signed TLS cert — NODE_TLS_REJECT_UNAUTHORIZED=0 required
// in dev, or pass a custom agent with `rejectUnauthorized: false`.

export interface GatewayAggregates {
  site: {
    lastCommunicationTime: string;
    instantPowerW: number;   // positive = import from grid, negative = export
    instantReactivePowerVar: number;
    instantApparentPowerVa: number;
    frequency: number;
    energyExportedWh: number;
    energyImportedWh: number;
    instantAverageCurrent: number;
    instantAverageVoltage: number;
    instantTotalCurrent: number;
  };
  battery: {
    lastCommunicationTime: string;
    instantPowerW: number;   // positive = discharging, negative = charging
    instantReactivePowerVar: number;
    instantApparentPowerVa: number;
    frequency: number;
    energyExportedWh: number;
    energyImportedWh: number;
    instantAverageCurrent: number;
    instantAverageVoltage: number;
    instantTotalCurrent: number;
  };
  load: {
    lastCommunicationTime: string;
    instantPowerW: number;   // home consumption
    instantReactivePowerVar: number;
    instantApparentPowerVa: number;
    frequency: number;
    energyExportedWh: number;
    energyImportedWh: number;
    instantAverageCurrent: number;
    instantAverageVoltage: number;
    instantTotalCurrent: number;
  };
  solar: {
    lastCommunicationTime: string;
    instantPowerW: number;   // solar production
    instantReactivePowerVar: number;
    instantApparentPowerVa: number;
    frequency: number;
    energyExportedWh: number;
    energyImportedWh: number;
    instantAverageCurrent: number;
    instantAverageVoltage: number;
    instantTotalCurrent: number;
  };
}

export interface GatewaySOE {
  percentage: number;  // battery state of energy 0–100
}

export interface GatewaySiteMaster {
  running: boolean;
  uptime_seconds: number;
  connected_to_tesla: boolean;
  power_supply_mode: boolean;
}

export interface GatewaySnapshot {
  timestamp: Date;
  solarW: number;
  homeLoadW: number;
  batteryW: number;       // positive = discharging
  gridW: number;          // positive = importing
  batteryPct: number;
  connectedToTesla: boolean;
  // Derived
  solarToHome: number;    // solar directly consumed by home
  solarToBattery: number; // solar charging battery
  solarToGrid: number;    // solar exported to grid
  gridToHome: number;     // grid powering home
  gridToBattery: number;  // grid charging battery
}

function deriveFlows(agg: GatewayAggregates, soe: GatewaySOE): GatewaySnapshot {
  const solarW = Math.max(0, agg.solar.instantPowerW);
  const homeLoadW = Math.max(0, agg.load.instantPowerW);
  const gridW = agg.site.instantPowerW;      // + = import, - = export
  const batteryW = agg.battery.instantPowerW; // + = discharge, - = charge

  // Simple flow decomposition
  const gridImport = Math.max(0, gridW);
  const gridExport = Math.max(0, -gridW);
  const batteryDischarge = Math.max(0, batteryW);
  const batteryCharge = Math.max(0, -batteryW);

  // Solar allocation (heuristic, not exact metering)
  const solarToHome = Math.min(solarW, homeLoadW);
  const solarExcess = Math.max(0, solarW - solarToHome);
  const solarToBattery = Math.min(solarExcess, batteryCharge);
  const solarToGrid = Math.max(0, solarExcess - solarToBattery);

  return {
    timestamp: new Date(),
    solarW,
    homeLoadW,
    batteryW,
    gridW,
    batteryPct: soe.percentage,
    connectedToTesla: false, // filled from siteMaster
    solarToHome,
    solarToBattery,
    solarToGrid,
    gridToHome: gridImport,
    gridToBattery: Math.max(0, batteryCharge - solarToBattery),
  };
}

export class TeslaGatewayClient {
  private baseUrl: string;
  private authCookie: string | null = null;

  constructor(gatewayIp: string) {
    // Gateway uses self-signed cert — always https
    this.baseUrl = `https://${gatewayIp}`;
  }

  private async request<T>(path: string, options?: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(this.authCookie ? { Cookie: this.authCookie } : {}),
        ...options?.headers,
      },
    });

    if (!res.ok) {
      throw new Error(`Gateway ${path} returned ${res.status}`);
    }

    return res.json() as Promise<T>;
  }

  async login(email: string, password: string): Promise<void> {
    const res = await fetch(`${this.baseUrl}/api/login/Basic`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'customer', password, email, force_sm_off: false }),
    });

    if (!res.ok) throw new Error('Gateway login failed');

    // Capture auth cookie from Set-Cookie header
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      this.authCookie = setCookie.split(';')[0] ?? null;
    }
  }

  async getAggregates(): Promise<GatewayAggregates> {
    return this.request<GatewayAggregates>('/api/meters/aggregates');
  }

  async getSOE(): Promise<GatewaySOE> {
    return this.request<GatewaySOE>('/api/system_status/soe');
  }

  async getSiteMaster(): Promise<GatewaySiteMaster> {
    return this.request<GatewaySiteMaster>('/api/sitemaster');
  }

  async getSnapshot(): Promise<GatewaySnapshot> {
    const [agg, soe, siteMaster] = await Promise.all([
      this.getAggregates(),
      this.getSOE(),
      this.getSiteMaster(),
    ]);

    const snapshot = deriveFlows(agg, soe);
    snapshot.connectedToTesla = siteMaster.connected_to_tesla;
    return snapshot;
  }
}
