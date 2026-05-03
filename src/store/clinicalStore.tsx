// app/stores/clinicalStore.ts

import { EventClient } from "@tanstack/devtools-event-client";
import { Store } from "@tanstack/store";
import React from "react";

interface ClinicalStoreState {
  vitalSigns: {
    temperature: number | null;
    bloodPressure: string | null;
    heartRate: number | null;
    oxygenSaturation: number | null;
  };
  medications: Array<{
    name: string;
    dosage: string;
    frequency: string;
    prescribedAt: Date;
  }>;
  labResults: Array<{
    testName: string;
    result: string;
    referenceRange: string;
    date: Date;
  }>;
}

export const clinicalStore = new Store<ClinicalStoreState>({
  vitalSigns: {
    temperature: null,
    bloodPressure: null,
    heartRate: null,
    oxygenSaturation: null
  },
  medications: [],
  labResults: []
});

interface ClinicalEventMap {
  state: ClinicalStoreState;
}

// Devtools setup
class ClinicalStoreDevtools extends EventClient<ClinicalEventMap> {
  constructor() {
    super({ pluginId: "clinical-store-devtools" });
  }
}

const devtools = new ClinicalStoreDevtools();

clinicalStore.subscribe(() => {
  devtools.emit("state", clinicalStore.state);
});

export const clinicalStoreDevtoolsPanel = {
  name: "🏥 Clinical Data",
  render: () => {
    const [state, setState] = React.useState(clinicalStore.state);

    React.useEffect(() => {
      return devtools.on("state", e => setState(e.payload));
    }, []);

    return (
      <div className='p-4'>
        <h2 className='mb-4 font-bold text-lg'>Clinical Data</h2>

        <div className='grid grid-cols-2 gap-4'>
          <div>
            <h3 className='font-semibold'>Vital Signs</h3>
            <div className='space-y-1 text-sm'>
              <div>Temperature: {state.vitalSigns.temperature || "—"}°C</div>
              <div>Blood Pressure: {state.vitalSigns.bloodPressure || "—"}</div>
              <div>Heart Rate: {state.vitalSigns.heartRate || "—"} bpm</div>
              <div>O₂ Saturation: {state.vitalSigns.oxygenSaturation || "—"}%</div>
            </div>
          </div>

          <div>
            <h3 className='font-semibold'>Recent Medications</h3>
            <div className='max-h-48 overflow-auto text-sm'>
              {state.medications.slice(-5).map((med, i) => (
                <div
                  className='mb-2 rounded bg-gray-50 p-1'
                  key={i}
                >
                  <div className='font-medium'>{med.name}</div>
                  <div className='text-xs'>
                    {med.dosage} - {med.frequency}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }
};
