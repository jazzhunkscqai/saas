import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import { download, generateCsv, mkConfig } from 'export-to-csv';
import { Card } from '@/components/ui/card';

interface GstFilingsTabProps {
  startDate: Date;
  endDate: Date;
}

const fetchGstFilings = async (startDate: Date, endDate: Date) => {
  const { data } = await api.get('/gst/filings', {
    params: {
      startDate: format(startDate, 'yyyy-MM-dd'),
      endDate: format(endDate, 'yyyy-MM-dd'),
    },
  });
  return data;
};

const csvConfig = mkConfig({
  fieldSeparator: ',',
  decimalSeparator: '.',
  useKeysAsHeaders: true,
  filename: `gstr1-report-${format(new Date(), 'yyyy-MM-dd')}`,
});

const GstFilingsTab = ({ startDate, endDate }: GstFilingsTabProps) => {
  const { data: filings, isLoading, isError } = useQuery({
    queryKey: ['gstFilings', startDate, endDate],
    queryFn: () => fetchGstFilings(startDate, endDate),
  });

  const handleExport = () => {
    if (filings) {
      const csvData = filings.map((p: any) => ({
        InvoiceDate: format(new Date(p.paymentDate), 'dd-MM-yyyy'),
        InvoiceNumber: p.receiptNumber,
        PlaceOfSupply: p.placeOfSupply,
        TaxableValue: p.taxableAmount,
        GSTRate: p.gstRate,
        CGST: p.cgstAmount,
        SGST: p.sgstAmount,
        IGST: p.igstAmount,
        TotalAmount: p.amount,
      }));
      const csv = generateCsv(csvConfig)(csvData);
      download(csvConfig)(csv);
    }
  };

  if (isLoading) return <p>Loading filings...</p>;
  if (isError) return <p>Error fetching filings.</p>;

  return (
    <div className="mt-4">
      <div className="flex justify-end mb-4">
        <Button onClick={handleExport} disabled={!filings || filings.length === 0}>
          Export to CSV
        </Button>
      </div>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice Date</TableHead>
              <TableHead>Invoice #</TableHead>
              <TableHead>Place of Supply</TableHead>
              <TableHead className="text-right">Taxable Value</TableHead>
              <TableHead className="text-right">GST Rate</TableHead>
              <TableHead className="text-right">CGST</TableHead>
              <TableHead className="text-right">SGST</TableHead>
              <TableHead className="text-right">IGST</TableHead>
              <TableHead className="text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filings?.map((payment: any) => (
              <TableRow key={payment.id}>
                <TableCell>{format(new Date(payment.paymentDate), 'dd-MM-yyyy')}</TableCell>
                <TableCell>{payment.receiptNumber}</TableCell>
                <TableCell>{payment.placeOfSupply}</TableCell>
                <TableCell className="text-right">₹{payment.taxableAmount.toFixed(2)}</TableCell>
                <TableCell className="text-right">{payment.gstRate}%</TableCell>
                <TableCell className="text-right">₹{payment.cgstAmount.toFixed(2)}</TableCell>
                <TableCell className="text-right">₹{payment.sgstAmount.toFixed(2)}</TableCell>
                <TableCell className="text-right">₹{payment.igstAmount.toFixed(2)}</TableCell>
                <TableCell className="text-right">₹{payment.amount.toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
};

export default GstFilingsTab;
