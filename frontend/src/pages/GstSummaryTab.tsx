import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { format } from 'date-fns';
import { IndianRupee } from 'lucide-react';

interface GstSummaryTabProps {
  startDate: Date;
  endDate: Date;
}

const fetchGstSummary = async (startDate: Date, endDate: Date) => {
  const { data } = await api.get('/gst/summary', {
    params: {
      startDate: format(startDate, 'yyyy-MM-dd'),
      endDate: format(endDate, 'yyyy-MM-dd'),
    },
  });
  return data;
};

const GstSummaryTab = ({ startDate, endDate }: GstSummaryTabProps) => {
  const { data: summary, isLoading, isError } = useQuery({
    queryKey: ['gstSummary', startDate, endDate],
    queryFn: () => fetchGstSummary(startDate, endDate),
  });

  if (isLoading) return <p>Loading summary...</p>;
  if (isError) return <p>Error fetching summary.</p>;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mt-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Taxable Value</CardTitle>
          <IndianRupee className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">₹{summary.totalTaxableValue.toFixed(2)}</div>
          <p className="text-xs text-muted-foreground">
            Across {summary.totalTransactions} transactions
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">CGST Payable</CardTitle>
          <IndianRupee className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">₹{summary.totalCgst.toFixed(2)}</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">SGST Payable</CardTitle>
          <IndianRupee className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">₹{summary.totalSgst.toFixed(2)}</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">IGST Payable</CardTitle>
          <IndianRupee className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">₹{summary.totalIgst.toFixed(2)}</div>
        </CardContent>
      </Card>
    </div>
  );
};

export default GstSummaryTab;
