import { AllCommunityModule, type GridApi, type GridReadyEvent, ModuleRegistry, themeQuartz } from "ag-grid-community";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-quartz.css";
import { AgGridReact } from "ag-grid-react";
import { useMemo, useState } from "react";

ModuleRegistry.registerModules([AllCommunityModule]);

const myTheme = themeQuartz.withParams({
  backgroundColor: "#faf9f6",
  foregroundColor: "#1c1917",
  headerBackgroundColor: "#e7e5e4",
  borderColor: "#d6d3d1",
  rowHoverColor: "#f5f5f4",
  selectedRowBackgroundColor: "#e7e5e4"
});

interface DataGridProps<TData = unknown> {
  rowData: TData[];
  columnDefs: import("ag-grid-community").ColDef<TData>[];
  pagination?: boolean;
  paginationPageSize?: number;
  onSelectionChanged?: (selectedRows: TData[]) => void;
}

export function DataGrid<TData = unknown>({
  rowData,
  columnDefs,
  pagination = true,
  paginationPageSize = 20,
  onSelectionChanged
}: DataGridProps<TData>) {
  const [gridApi, setGridApi] = useState<GridApi<TData> | null>(null);

  const defaultColDef = useMemo(
    () => ({
      sortable: true,
      filter: true,
      resizable: true,
      editable: false
    }),
    []
  );

  const onGridReady = (params: GridReadyEvent<TData>) => {
    setGridApi(params.api);
    params.api.sizeColumnsToFit();
  };

  const handleSelectionChanged = () => {
    if (onSelectionChanged && gridApi) {
      const selectedRows = gridApi.getSelectedRows();
      onSelectionChanged(selectedRows);
    }
  };

  return (
    <div
      className='ag-theme-quartz'
      style={{ height: "600px", width: "100%" }}
    >
      <AgGridReact
        animateRows={true}
        columnDefs={columnDefs}
        defaultColDef={defaultColDef}
        onGridReady={onGridReady}
        onSelectionChanged={handleSelectionChanged}
        pagination={pagination}
        paginationPageSize={paginationPageSize}
        rowData={rowData}
        rowSelection='multiple'
        theme={myTheme}
      />
    </div>
  );
}
