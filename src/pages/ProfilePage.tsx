import React, { useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getApiErrorMessage } from '../services/api';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [street, setStreet] = useState(user?.address?.street || '');
  const [city, setCity] = useState(user?.address?.city || '');
  const [postalCode, setPostalCode] = useState(user?.address?.postalCode || '');
  const [instructions, setInstructions] = useState(user?.address?.instructions || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        fullName,
        phone,
        address: { street, city, postalCode, instructions },
      });
      showToast('Profile updated successfully.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to update profile.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="pb-6 border-b border-[#E7E5E4]">
        <h1 className="font-display text-3xl font-bold text-[#1C1917]">Account Profile</h1>
        <p className="text-sm text-[#57534E] mt-1">
          Manage your contact details and default delivery address.
        </p>
      </div>

      <div className="mt-6 bg-white border border-[#E7E5E4] rounded-xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-[#E7E5E4]">
          <div>
            <p className="text-xs text-[#78716C]">Registered Email</p>
            <p className="text-sm font-semibold text-[#1C1917]">{user?.email}</p>
          </div>
          {user?.isVerified ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              Email Verified
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
              <AlertCircle className="w-4 h-4" aria-hidden="true" />
              Verification Link Sent on Registration
            </span>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-4 mt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-sm font-medium text-[#1C1917] mb-1.5">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] text-sm focus:outline-none focus:ring-2 focus:ring-[#C83222]"
              />
            </div>

            <div>
              <label htmlFor="prof-phone" className="block text-sm font-medium text-[#1C1917] mb-1.5">
                Phone Number
              </label>
              <input
                id="prof-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] text-sm focus:outline-none focus:ring-2 focus:ring-[#C83222]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prof-street" className="block text-sm font-medium text-[#1C1917] mb-1.5">
              Street Address
            </label>
            <input
              id="prof-street"
              type="text"
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder="House / Apartment / Street"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] text-sm focus:outline-none focus:ring-2 focus:ring-[#C83222]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-city" className="block text-sm font-medium text-[#1C1917] mb-1.5">
                City
              </label>
              <input
                id="prof-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] text-sm focus:outline-none focus:ring-2 focus:ring-[#C83222]"
              />
            </div>

            <div>
              <label htmlFor="prof-pin" className="block text-sm font-medium text-[#1C1917] mb-1.5">
                Postal Code
              </label>
              <input
                id="prof-pin"
                type="text"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] text-sm focus:outline-none focus:ring-2 focus:ring-[#C83222]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prof-inst" className="block text-sm font-medium text-[#1C1917] mb-1.5">
              Default Delivery Instructions
            </label>
            <input
              id="prof-inst"
              type="text"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] text-sm focus:outline-none focus:ring-2 focus:ring-[#C83222]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-lg bg-[#C83222] hover:bg-[#A62618] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>
    </main>
  );
}
