import { EventClient } from "@tanstack/devtools-event-client";
import { Store } from "@tanstack/store";
import React, { useEffect } from "react";

// Define your store state types
interface PatientStoreState {
  currentPatient: {
    id: string;
    name: string;
    age: number;
    parentName: string;
    phone: string;
    allergies: string[];
  } | null;
  consultations: Array<{
    id: string;
    date: Date;
    symptoms: string[];
    diagnosis: string;
    prescription: string;
  }>;
  isLoading: boolean;
  error: string | null;
}

// Extend event map for devtools
interface EventMap {
  "patient-store:state": PatientStoreState;
}

// Create devtools client
class PatientStoreDevtools extends EventClient<EventMap> {
  constructor() {
    super({ pluginId: "patient-store-devtools" });
  }
}

const devtools = new PatientStoreDevtools();

// Create your store
export const patientStore = new Store<PatientStoreState>({
  currentPatient: null,
  consultations: [],
  isLoading: false,
  error: null
});

// Subscribe to store changes and emit to devtools
patientStore.subscribe(() => {
  return devtools.emit("patient-store:state", patientStore.state);
});

// Export devtools panel configuration
export const patientStoreDevtoolsPanel = {
  name: "👶 Patient Store",
  render: () => {
    const [state, setState] = React.useState(patientStore.state);

    useEffect(() => {
      return devtools.on("patient-store:state", e => setState(e.payload));
    }, []);

    return (
      <div className='p-4'>
        <h2 className='mb-4 font-bold text-lg'>Patient Store State</h2>

        {state.currentPatient && (
          <div className='mb-4'>
            <h3 className='font-semibold'>Current Patient</h3>
            <pre className='rounded bg-gray-100 p-2 text-sm'>{JSON.stringify(state.currentPatient, null, 2)}</pre>
          </div>
        )}

        <div>
          <h3 className='font-semibold'>Consultations ({state.consultations.length})</h3>
          <pre className='max-h-64 overflow-auto rounded bg-gray-100 p-2 text-sm'>
            {JSON.stringify(state.consultations, null, 2)}
          </pre>
        </div>

        {state.isLoading && <div className='text-blue-500'>Loading...</div>}
        {state.error && <div className='text-red-500'>Error: {state.error}</div>}
      </div>
    );
  }
};
