// Table renderer for tabular data
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { TableConfig } from '../types';

interface TableRendererProps {
  config: TableConfig;
}

function formatValue(value: unknown, format?: string): string {
  if (value === null || value === undefined) return '—';
  
  switch (format) {
    case 'currency':
      return typeof value === 'number' 
        ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)
        : String(value);
    case 'number':
      return typeof value === 'number'
        ? new Intl.NumberFormat('en-US').format(value)
        : String(value);
    case 'percentage':
      return typeof value === 'number'
        ? `${(value * 100).toFixed(1)}%`
        : String(value);
    case 'date':
      try {
        return new Date(String(value)).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric'
        });
      } catch {
        return String(value);
      }
    default:
      return String(value);
  }
}

export function TableRenderer({ config }: TableRendererProps) {
  const { columns, rows } = config;

  if (!columns?.length || !rows?.length) {
    return (
      <p className="text-sm text-muted-foreground italic">No table data available</p>
    );
  }

  // Check if all rows are empty objects (cached stale data issue)
  const hasAnyRowData = rows.some(row => Object.keys(row).length > 0);
  if (!hasAnyRowData) {
    console.warn('[TableRenderer] All rows are empty objects - likely stale cache');
    return (
      <p className="text-sm text-muted-foreground italic">
        Unable to render table - no row data available
      </p>
    );
  }

  // Validate that columns actually match row data
  // If most cells would be empty, something went wrong with AI column detection
  const sampleRow = rows[0];
  const matchingColumns = columns.filter(col => 
    sampleRow[col.key] !== undefined && sampleRow[col.key] !== null
  );
  
  // If less than 50% of columns match, the AI likely misinterpreted the data
  if (matchingColumns.length < columns.length * 0.5) {
    console.warn('[TableRenderer] Column mismatch detected:', {
      expectedColumns: columns.map(c => c.key),
      actualKeys: Object.keys(sampleRow),
    });
    
    // Auto-generate columns from actual row keys
    const actualColumns = Object.keys(sampleRow)
      .filter(key => typeof sampleRow[key] !== 'object')
      .map(key => ({
        key,
        label: key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' '),
        format: 'text' as const
      }));
    
    if (actualColumns.length > 0) {
      return (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                {actualColumns.map((col) => (
                  <TableHead key={col.key} className="font-medium">
                    {col.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, idx) => (
                <TableRow key={idx}>
                  {actualColumns.map((col) => (
                    <TableCell key={col.key}>
                      {formatValue(row[col.key], col.format)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      );
    }
    
    // Complete fallback if no usable columns
    return (
      <p className="text-sm text-muted-foreground italic">
        Unable to render table structure
      </p>
    );
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((col) => (
              <TableHead key={col.key} className="font-medium">
                {col.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, idx) => (
            <TableRow key={idx}>
              {columns.map((col) => (
                <TableCell key={col.key}>
                  {formatValue(row[col.key], col.format)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
