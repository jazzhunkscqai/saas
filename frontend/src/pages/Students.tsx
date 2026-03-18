import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Plus, Search, Eye, X, UserPlus } from 'lucide-react';
import { studentsAPI, leadsAPI, approvalsAPI } from '@/lib/api';
import { useAuthStore, UserRole } from '@/stores/authStore';
import { hasPermission } from '@/lib/permissions';
import { Link, useSearchParams } from 'react-router-dom';

export default function Students() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [convertingLeadId, setConvertingLeadId] = useState<string | null>(null);
  const [convertingLeadData, setConvertingLeadData] = useState<any>(null);
  const [formData, setFormData] = useState({
    name: '',
    parentName: '',
    phone: '',
    email: '',
    class: '',
    course: '',
    totalFee: '',
    remarks: '',
    leadStatus: 'new',
    enrollmentDate: '',
    counselorId: '',
  });
  const [error, setError] = useState('');
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  // Handle action query param from quick actions
  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      setShowAddModal(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Handle convertLead query param - fetch lead data and open modal
  useEffect(() => {
    const leadId = searchParams.get('convertLead');
    if (leadId) {
      setConvertingLeadId(leadId);
      // Fetch the lead data
      leadsAPI.getOne(leadId).then((response) => {
        const lead = response.data;
        setConvertingLeadData(lead);
        
        // Determine the counselor - use last follow-up counselor, or original lead counselor
        // Follow-ups are ordered by createdAt DESC, so first one is the latest
        let counselorId = lead.counselorId;
        if (lead.followUps && lead.followUps.length > 0) {
          // Get the latest follow-up's counselor (first in array due to DESC order)
          const lastFollowUp = lead.followUps[0];
          counselorId = lastFollowUp.addedById || lead.counselorId;
        }
        
        // Counselors convert to FOLLOW_UP status (will become CONVERTED after payment)
        // Other roles convert directly to CONVERTED status
        const isCounselor = user?.role === UserRole.COUNSELOR;
        const initialStatus = isCounselor ? 'follow_up' : 'converted';
        
        // Pre-fill form with lead data
        setFormData({
          name: lead.name || '',
          parentName: lead.parentName || '',
          phone: lead.phone || '',
          email: lead.email || '',
          class: lead.class || '',
          course: lead.interestedCourse || '',
          totalFee: '',
          remarks: lead.initialRemarks || '',
          leadStatus: initialStatus,
          enrollmentDate: new Date().toISOString().split('T')[0],
          counselorId: counselorId || '',
        });
        setShowAddModal(true);
        setSearchParams({}, { replace: true });
      }).catch((err) => {
        console.error('Failed to fetch lead:', err);
        setError('Failed to fetch lead data');
        setSearchParams({}, { replace: true });
      });
    }
  }, [searchParams, setSearchParams, user?.role]);

  const { data: students, isLoading } = useQuery({
    queryKey: ['students'],
    queryFn: async () => {
      const response = await studentsAPI.getAll();
      return response.data;
    },
  });

  const addStudentMutation = useMutation({
    mutationFn: async (data: any) => {
      const isCounselor = user?.role === UserRole.COUNSELOR;
      
      const payload = {
        ...data,
        totalFee: parseFloat(data.totalFee),
      };
      
      // Only include optional fields if they have values
      if (!payload.counselorId) {
        delete payload.counselorId;
      }
      if (!payload.enrollmentDate) {
        delete payload.enrollmentDate;
      }
      
      console.log('[AddStudent] Sending payload:', payload);
      
      // If counselor is converting a lead, submit for approval instead of direct creation
      if (isCounselor && convertingLeadId) {
        console.log('[AddStudent] Counselor converting lead - submitting for approval');

        // Ensure all required fields for Student entity are present and correctly typed
        const context = {
          name: payload.name || '',
          parentName: payload.parentName || '',
          phone: payload.phone || '',
          email: payload.email || '',
          class: payload.class || '',
          course: payload.course || '',
          totalFee: Number(payload.totalFee) || 0,
          discount: Number(payload.discount) || 0,
          paidAmount: 0,
          branchId: convertingLeadData?.branchId || payload.branchId || '',
          businessId: convertingLeadData?.businessId || payload.businessId || '',
          counselorId: payload.counselorId || user?.id || '',
          leadId: convertingLeadId,
          leadData: convertingLeadData,
          leadStatus: 'follow_up',
          gender: payload.gender || '',
          dob: payload.dob || '',
          school: payload.school || '',
          board: payload.board || '',
          reason: `Lead conversion request for ${payload.name} - Total Fee: ₹${Number(payload.totalFee).toLocaleString()}`,
          counselorName: user?.name || 'Unknown Counselor',
          counselorEmail: user?.email || '',
        };

        const approvalPayload = {
          type: 'lead_conversion',
          entityId: convertingLeadId,
          context,
        };

        await approvalsAPI.create(approvalPayload);

        // Update lead status to pending_conversion so it shows in follow-up with special indicator
        await leadsAPI.update(convertingLeadId, { status: 'pending_conversion' });

        return { data: { isApprovalSubmitted: true } };
      }
      
      // Non-counselor roles or non-lead conversion - create student directly
      const response = await studentsAPI.create(payload);
      
      // If we're converting a lead, update the lead status
      if (convertingLeadId && response.data?.id) {
        console.log('[ConvertLead] Converting lead:', convertingLeadId, 'to student:', response.data.id);
        await leadsAPI.convert(convertingLeadId, response.data.id);
      }
      
      return response;
    },
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['lead-stats'] });
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
      
      // Show different message if approval was submitted
      if (response?.data?.isApprovalSubmitted) {
        alert('Lead conversion submitted for approval. The student will be created once approved by Branch Manager or Super Admin.');
      }
      
      setShowAddModal(false);
      setConvertingLeadId(null);
      setConvertingLeadData(null);
      setFormData({
        name: '',
        parentName: '',
        phone: '',
        email: '',
        class: '',
        course: '',
        totalFee: '',
        remarks: '',
        leadStatus: 'new',
        enrollmentDate: '',
        counselorId: '',
      });
      setError('');
    },
    onError: (err: any) => {
      console.error('[AddStudent] Error:', err);
      setError(err.response?.data?.message || 'Failed to add student');
    },
  });

  const canAddStudent = hasPermission(user?.role as any, 'canAddStudent');

  const filteredStudents = students?.filter((student: any) =>
    student.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-dark-900">Students</h1>
          <p className="text-dark-600 mt-1">Manage student enrollments and records</p>
        </div>
        {canAddStudent && (
          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Add Student
          </button>
        )}
      </div>

      <div className="card mb-6">
        <div className="flex items-center gap-2 px-4 py-2 bg-gray-50 rounded-lg">
          <Search className="w-5 h-5 text-dark-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search students..."
            className="flex-1 bg-transparent border-none focus:outline-none text-sm"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Student
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Contact
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Course
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Fee Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredStudents?.map((student: any, index: number) => (
                  <motion.tr
                    key={student.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="hover:bg-gray-50"
                  >
                    <td className="px-6 py-4">
                      <div>
                        <p className="text-sm font-semibold text-dark-900">{student.name}</p>
                        <p className="text-xs text-primary-600 font-mono">{student.enrollmentId}</p>
                        <p className="text-xs text-dark-600">{student.class}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div>
                        <p className="text-sm text-dark-900">{student.phone}</p>
                        <p className="text-xs text-dark-600">{student.parentName}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded">
                        {student.course}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm">
                        <p className="text-dark-900 font-semibold">
                          ₹{Number(student.paidAmount || 0).toLocaleString()} / ₹
                          {Number(student.totalFee || 0).toLocaleString()}
                        </p>
                        <div className="w-24 h-2 bg-gray-200 rounded-full mt-1">
                          <div
                            className="h-full bg-primary-500 rounded-full"
                            style={{
                              width: `${Number(student.totalFee) > 0 ? (Number(student.paidAmount || 0) / Number(student.totalFee)) * 100 : 0}%`,
                            }}
                          ></div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <Link
                        to={`/app/students/${student.id}`}
                        className="inline-flex items-center gap-1 text-sm text-primary-600 hover:text-primary-700 font-medium"
                      >
                        <Eye className="w-4 h-4" />
                        View
                      </Link>
                      {/* Branch Manager/Admin: Delete button (direct) */}
                      {(user?.role === UserRole.BRANCH_MANAGER || user?.role === UserRole.SUPER_ADMIN || user?.role === UserRole.MASTER_ADMIN) && (
                        <button
                          className="ml-2 btn-danger text-xs px-2 py-1 rounded"
                          onClick={async () => {
                            if (!window.confirm('Are you sure you want to delete this student? This action cannot be undone.')) return;
                            try {
                              await studentsAPI.delete(student.id);
                              alert('Student deleted successfully.');
                              queryClient.invalidateQueries({ queryKey: ['students'] });
                            } catch (err: any) {
                              alert(err?.response?.data?.message || 'Failed to delete student');
                            }
                          }}
                        >
                          Delete
                        </button>
                      )}
                      {/* Other roles: Request Delete button */}
                      {!(user?.role === UserRole.BRANCH_MANAGER || user?.role === UserRole.SUPER_ADMIN || user?.role === UserRole.MASTER_ADMIN) && (
                        <button
                          className="ml-2 btn-danger text-xs px-2 py-1 rounded"
                          onClick={async () => {
                            try {
                              await studentsAPI.requestDelete(student.id);
                              alert('Delete request submitted for approval.');
                              queryClient.invalidateQueries({ queryKey: ['approvals'] });
                            } catch (err: any) {
                              alert(err?.response?.data?.message || 'Failed to request delete');
                            }
                          }}
                        >
                          Request Delete
                        </button>
                      )}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredStudents?.length === 0 && (
            <div className="text-center py-12 text-dark-600">
              No students found
            </div>
          )}
        </div>
      )}

      {/* Add Student Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                {convertingLeadId && <UserPlus className="w-5 h-5 text-green-600" />}
                <h3 className="text-lg font-bold">
                  {convertingLeadId ? 'Convert Lead to Student' : 'Add New Student'}
                </h3>
              </div>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setConvertingLeadId(null);
                  setConvertingLeadData(null);
                  setError('');
                }}
                className="text-dark-400 hover:text-dark-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm mb-4">
                {error}
              </div>
            )}

            {convertingLeadData && (
              <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${
                user?.role === UserRole.COUNSELOR 
                  ? 'bg-amber-50 border border-amber-200' 
                  : 'bg-green-50 border border-green-200'
              }`}>
                <div className={`flex items-center gap-2 ${
                  user?.role === UserRole.COUNSELOR ? 'text-amber-800' : 'text-green-800'
                }`}>
                  <UserPlus className="w-4 h-4" />
                  <span className="font-medium">
                    {user?.role === UserRole.COUNSELOR 
                      ? 'Submit Lead Conversion for Approval'
                      : 'Converting lead to student'}
                  </span>
                </div>
                <p className={`mt-1 ${
                  user?.role === UserRole.COUNSELOR ? 'text-amber-600' : 'text-green-600'
                }`}>
                  {user?.role === UserRole.COUNSELOR 
                    ? 'This will be sent to Branch Manager/Super Admin for approval. After approval, student will remain in "Follow Up" status until fee payment is received.'
                    : 'Lead information has been pre-filled. Please enter the fee details and confirm.'}
                </p>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                addStudentMutation.mutate(formData);
              }}
              className="space-y-4"
            >
              {/* Row 1: Name and Parent Name */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Student Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="input"
                    placeholder="John Doe"
                    required
                  />
                </div>
                <div>
                  <label className="label">Parent Name</label>
                  <input
                    type="text"
                    value={formData.parentName}
                    onChange={(e) => setFormData({ ...formData, parentName: e.target.value })}
                    className="input"
                    placeholder="Jane Doe"
                  />
                </div>
              </div>

              {/* Row 2: Phone and Email */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Phone *</label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="input"
                    placeholder="+91 XXXXXXXXXX"
                    required
                  />
                </div>
                <div>
                  <label className="label">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="input"
                    placeholder="john@example.com"
                  />
                </div>
              </div>

              {/* Row 3: Class and Course */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Class *</label>
                  <input
                    type="text"
                    value={formData.class}
                    onChange={(e) => setFormData({ ...formData, class: e.target.value })}
                    className="input"
                    placeholder="e.g., 10th, 12th"
                    required
                  />
                </div>
                <div>
                  <label className="label">Course *</label>
                  <input
                    type="text"
                    value={formData.course}
                    onChange={(e) => setFormData({ ...formData, course: e.target.value })}
                    className="input"
                    placeholder="e.g., JEE, NEET"
                    required
                  />
                </div>
              </div>

              {/* Row 4: Total Fee and Lead Status */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Total Fee (₹) *</label>
                  <input
                    type="number"
                    value={formData.totalFee}
                    onChange={(e) => setFormData({ ...formData, totalFee: e.target.value })}
                    className="input"
                    placeholder="50000"
                    step="0.01"
                    required
                  />
                </div>
                <div>
                  <label className="label">Lead Status</label>
                  <select
                    value={formData.leadStatus}
                    onChange={(e) => setFormData({ ...formData, leadStatus: e.target.value })}
                    className="input"
                  >
                    <option value="new">New</option>
                    <option value="follow_up">Follow Up</option>
                    <option value="converted">Converted</option>
                    <option value="dropped">Dropped</option>
                  </select>
                </div>
              </div>

              {/* Row 5: Enrollment Date */}
              <div>
                <label className="label">Enrollment Date</label>
                <input
                  type="date"
                  value={formData.enrollmentDate}
                  onChange={(e) => setFormData({ ...formData, enrollmentDate: e.target.value })}
                  className="input"
                />
              </div>

              {/* Row 6: Remarks */}
              <div>
                <label className="label">Remarks</label>
                <textarea
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  className="input min-h-20 resize-none"
                  placeholder="Any additional notes..."
                />
              </div>

              {/* Buttons */}
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setConvertingLeadId(null);
                    setConvertingLeadData(null);
                    setError('');
                  }}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addStudentMutation.isPending}
                  className="btn-primary flex-1"
                >
                  {addStudentMutation.isPending 
                    ? (convertingLeadId 
                        ? (user?.role === UserRole.COUNSELOR ? 'Submitting...' : 'Converting...') 
                        : 'Saving...') 
                    : (convertingLeadId 
                        ? (user?.role === UserRole.COUNSELOR ? 'Submit for Approval' : 'Convert to Student')
                        : 'Add Student')}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
