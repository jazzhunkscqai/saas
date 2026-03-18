export type ApprovalStatus = 'pending' | 'approved' | 'rejected';
export type ApprovalType = 'expense' | 'refund' | 'fee_update' | 'fee_correction' | 'student_edit' | 'material_request' | 'leave_request' | 'lead_conversion';

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface Approval {
  id: string;
  type: ApprovalType;
  status: ApprovalStatus;
  reason: string;
  rejectionReason?: string;
  createdAt: string;
  requestData: any;
  requestedBy: string;
  approvedBy?: string;
  requester?: User;
  approver?: User;
}
