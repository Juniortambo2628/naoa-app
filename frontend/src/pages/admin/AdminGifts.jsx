import { useState, useEffect } from 'react';
import { Gift, Plus, Edit, Save, DollarSign, CheckCircle, Trash2, Heart, ListChecks, Undo2, Eye, EyeOff } from 'lucide-react';
import { useGifts } from '../../hooks/useApiHooks';
import { giftService } from '../../services/api';
import ImageUpload from '../../components/admin/ImageUpload';
import { Badge, Button } from '@okjt/ui';
import { AdminPageHero, AdminModal, EmptyState, AdminSummaryCards, useSearch, useCrudHandlers, useFilteredItems, AdminInput, AdminTextarea, useAdminAction, useBulkAdminAction } from '@okjt/dashboard';
import { formatMoney } from '../../config/budget';
import Page, { PickList, PickMark } from '../../components/admin/Page';
import usePicks from '../../hooks/usePicks';
import GiftImage from '../../components/GiftImage';

// A gift is reserved once a guest claims it (cash funds never are); hidden
// gifts (is_available off) stay in the registry but guests don't see them.
const isReservedGift = (gift) => !!gift.claimed;
const isAvailableGift = (gift) => gift.is_available && !gift.claimed;

function matchesView(gift, view) {
  if (view === 'available') return isAvailableGift(gift);
  if (view === 'reserved') return isReservedGift(gift);
  if (view === 'hidden') return !gift.is_available;
  if (view === 'cash') return gift.is_cash_fund;
  if (view.startsWith('category:')) return gift.category === view.slice('category:'.length);
  return true;
}

export default function AdminGifts() {
  const { data: gifts = [], isLoading: loading, refetch } = useGifts();
  const { searchQuery } = useSearch();
  const { selectedItem, modalOpen, setModalOpen, handleAdd, handleEdit, handleSave } = useCrudHandlers({
    service: giftService,
    onRefresh: refetch,
  });

  const [viewMode, setViewMode] = useState('grid');
  const [claimsGiftId, setClaimsGiftId] = useState(null);

  // Keep the open claims modal pointed at the live gift so it reflects refetches.
  const claimsGift = claimsGiftId ? gifts.find((g) => g.id === claimsGiftId) : null;

  const removeClaim = useAdminAction((claimId) => giftService.removeClaim(claimId), {
    confirm: 'Remove this claim? The gift will become available again.',
    success: 'Claim removed',
    error: 'Failed to remove claim',
    onSuccess: () => refetch(),
  });

  const [view, setView] = useState('all');
  const filteredGifts = useFilteredItems(gifts, searchQuery, (gift, searchLower) =>
    gift.name.toLowerCase().includes(searchLower) ||
    (gift.description && gift.description.toLowerCase().includes(searchLower))
  ).filter((gift) => matchesView(gift, view));

  // Availability views, then one per category the registry uses.
  const categories = [...new Set(gifts.map((g) => g.category).filter(Boolean))].sort();
  const views = [
    { id: 'all', label: 'All gifts', icon: Gift },
    { id: 'available', label: 'Available', icon: CheckCircle },
    { id: 'reserved', label: 'Reserved', icon: Heart },
    { id: 'cash', label: 'Cash funds', icon: DollarSign },
    { id: 'hidden', label: 'Hidden', icon: EyeOff },
    ...categories.map((c) => ({ id: `category:${c}`, label: c, group: 'Category' })),
  ];

  const stats = {
    total: gifts.length,
    available: gifts.filter(isAvailableGift).length,
    reserved: gifts.filter(isReservedGift).length,
    cashFunds: gifts.filter(g => g.is_cash_fund).length,
  };

  const statCards = [
    { label: 'Total Gifts', value: stats.total, icon: Gift, color: '#A67B5B' },
    { label: 'Available', value: stats.available, icon: CheckCircle, color: '#8B9A7D' },
    { label: 'Reserved', value: stats.reserved, icon: Heart, color: '#D4A59A' },
    { label: 'Cash Funds', value: stats.cashFunds, icon: DollarSign, color: '#C8A68E' },
  ];

  const afterBulk = () => { picks.clear(); refetch(); };
  const bulkDelete = useBulkAdminAction((id) => giftService.delete(id), {
    confirm: (ids) => (ids.length === 1 ? 'Delete this gift?' : `Delete ${ids.length} selected gifts?`),
    success: (count) => (count === 1 ? 'Gift deleted' : `${count} gifts deleted`),
    onSuccess: afterBulk,
  });
  const bulkShow = useBulkAdminAction((id) => giftService.update(id, { is_available: true }), { success: 'Guests can see it now', onSuccess: afterBulk });
  const bulkHide = useBulkAdminAction((id) => giftService.update(id, { is_available: false }), { success: 'Hidden from guests', onSuccess: afterBulk });

  const picks = usePicks(filteredGifts, (chosen, ids) => {
    const one = chosen.length === 1 ? chosen[0] : null;
    const claims = one?.claims?.length || 0;
    return {
      label: one ? one.name : `${chosen.length} gifts`,
      actions: [
        { id: 'edit', label: 'Edit', icon: Edit, variant: 'secondary', hidden: !one, onClick: () => handleEdit(one) },
        { id: 'claims', label: one?.is_cash_fund ? `Contributions (${claims})` : 'Undo reservation', icon: Undo2, readOnly: true, hidden: !claims, onClick: () => setClaimsGiftId(one.id) },
        { id: 'show', label: 'Show to guests', icon: Eye, action: bulkShow, args: [ids], hidden: chosen.every((g) => g.is_available) },
        { id: 'hide', label: 'Hide from guests', icon: EyeOff, action: bulkHide, args: [ids], hidden: !chosen.some((g) => g.is_available) },
        { id: 'delete', label: 'Delete', icon: Trash2, variant: 'danger', action: bulkDelete, args: [ids] },
      ],
    };
  });

  return (
    <Page
        selection={picks.selection}
        actions={[
          { id: 'add-gift', label: 'Add Gift', icon: Plus, variant: 'secondary', onClick: handleAdd },
          { id: 'select-all', label: 'Select all', icon: ListChecks, onClick: () => picks.set(filteredGifts.map((g) => g.id)), hidden: filteredGifts.length === 0 },
        ]}
        hero={
          <AdminPageHero
            title="Gift Registry"
            description="What guests can give, and what’s taken"
            breadcrumb="Gifts"
          />
        }
        summary={<AdminSummaryCards cards={statCards} columns={4} />}
        search="Search gifts…"
        filters={{ view: { options: ['grid', 'list'], value: viewMode, onChange: setViewMode } }}
        panel={{
          id: 'gifts',
          title: 'Registry',
          icon: Gift,
          subtitle: `${stats.available} of ${stats.total} still available to guests`,
          items: views.map((v) => ({ ...v, count: gifts.filter((gift) => matchesView(gift, v.id)).length })),
          activeId: views.some((v) => v.id === view) ? view : 'all',
          onChange: setView,
        }}
      >
        {loading ? (
          <EmptyState loading />
        ) : filteredGifts.length === 0 ? (
          <EmptyState icon={Gift} message="No gifts in the registry yet" searchQuery={searchQuery} action={{ label: 'Add a gift', onClick: handleAdd }} />
        ) : viewMode === 'grid' ? (
          <GiftGrid gifts={filteredGifts} picks={picks} />
        ) : (
          <PickList
            rows={filteredGifts}
            picks={picks}
            describe={(gift) => ({
              title: gift.name,
              leading: (
                <>
                  <PickMark picked={picks.has(gift.id)} className="mt-3.5" />
                  <GiftImage src={gift.image_url} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                </>
              ),
              trailing: <GiftStatus gift={gift} />,
              children: <p className="text-sm text-tone-500">{priceOf(gift)}{gift.is_cash_fund ? ' · cash fund' : ''}</p>,
            })}
          />
        )}

        <GiftModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onSave={handleSave}
          gift={selectedItem}
        />

        <ClaimsModal
          isOpen={!!claimsGift}
          onClose={() => setClaimsGiftId(null)}
          gift={claimsGift}
          removeClaim={removeClaim}
        />
    </Page>
  );
}

const kes = (n) => formatMoney(n || 0, 'KES');
const priceOf = (gift) => (gift.is_cash_fund && gift.price
  ? `${kes(gift.total_contributions)} of ${kes(gift.price)}`
  : gift.price ? kes(gift.price) : 'Any amount');

function GiftStatus({ gift }) {
  if (isReservedGift(gift)) return <Badge tone="wait">Reserved</Badge>;
  return gift.is_available ? <Badge tone="ok">Available</Badge> : <Badge>Hidden</Badge>;
}

/** The gifts as tiles with their photo; picking one puts its actions on the bar. */
function GiftGrid({ gifts, picks }) {
  return (
    <ul className="grid grid-cols-1 gap-4 @sm:grid-cols-2 @2xl:grid-cols-3 @5xl:grid-cols-4">
      {gifts.map((gift) => {
        const picked = picks.has(gift.id);
        return (
          <li
            key={gift.id}
            onClick={(e) => { if (!e.target.closest('a, button')) picks.toggle(gift.id); }}
            className={`cursor-pointer overflow-hidden rounded-xl border transition-colors ${picked ? 'border-accent ring-1 ring-accent' : 'border-tone-200 hover:border-accent'}`}
          >
            <div className="relative h-40">
              <GiftImage src={gift.image_url} alt="" className="h-full w-full object-cover" />
              <PickMark picked={picked} className="absolute left-3 top-3" />
            </div>
            <div className="p-4">
              <button type="button" aria-pressed={picked} onClick={() => picks.toggle(gift.id)} className="max-w-full truncate rounded text-left font-semibold text-ink">{gift.name}</button>
              <p className="mt-1 line-clamp-2 text-sm text-tone-500">{gift.description || 'No description yet.'}</p>
              {gift.is_cash_fund && gift.price && (
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-tone-200">
                  <div className="h-full rounded-full bg-positive" style={{ width: `${Math.min(100, ((gift.total_contributions || 0) / gift.price) * 100)}%` }} />
                </div>
              )}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">{priceOf(gift)}</span>
                <GiftStatus gift={gift} />
              </div>
              {gift.product_link && <a href={gift.product_link} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm text-accent hover:underline">See it in the shop</a>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function GiftModal({ isOpen, onClose, onSave, gift }) {
  const [formData, setFormData] = useState({
    name: '',
    price: '',
    image_url: '',
    product_link: '',
    is_cash_fund: false,
    description: ''
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (gift) {
      setFormData({
        name: gift.name || '',
        price: gift.price || '',
        image_url: gift.image_url || '',
        product_link: gift.product_link || '',
        is_cash_fund: !!gift.is_cash_fund,
        description: gift.description || ''
      });
    } else {
      setFormData({
        name: '',
        price: '',
        image_url: '',
        product_link: '',
        is_cash_fund: false,
        description: ''
      });
    }
  }, [gift, isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSave(formData);
      onClose();
    } catch {
      // useCrudHandlers already reported the error; keep the form open.
    }
    setLoading(false);
  };

  return (
    <AdminModal isOpen={isOpen} onClose={onClose} title={gift ? 'Edit Gift' : 'Add Gift'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <AdminInput label="Gift Name" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
        <AdminInput label="Price / Goal Amount" type="number" step="0.01" value={formData.price} onChange={e => setFormData({...formData, price: e.target.value})} />
        <AdminInput label="Product Link (Optional)" type="url" value={formData.product_link} onChange={e => setFormData({...formData, product_link: e.target.value})} placeholder="https://..." />
        <div>
          <label className="block text-sm font-medium text-tone-600 mb-1">Gift Image</label>
          <ImageUpload
            currentImage={formData.image_url}
            onUpload={(url) => setFormData(prev => ({ ...prev, image_url: url }))}
          />
        </div>
        <div className="flex items-center gap-2 py-2">
          <input type="checkbox" id="cashFund" className="w-4 h-4 text-accent" checked={formData.is_cash_fund} onChange={e => setFormData({...formData, is_cash_fund: e.target.checked})} />
          <label htmlFor="cashFund" className="text-sm font-medium text-tone-700">This is a Cash Fund</label>
        </div>
        <AdminTextarea label="Description (Optional)" rows={2} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
        <Button edit type="submit" variant="secondary" fullWidth loading={loading} icon={Save}>Save Gift</Button>
      </form>
    </AdminModal>
  );
}

function ClaimsModal({ isOpen, onClose, gift, removeClaim }) {
  const claims = gift?.claims || [];
  const isCashFund = !!gift?.is_cash_fund;

  return (
    <AdminModal isOpen={isOpen} onClose={onClose} title={gift ? `${isCashFund ? 'Contributions' : 'Reservation'} · ${gift.name}` : ''}>
      {claims.length === 0 ? (
        <p className="py-6 text-center text-sm text-tone-500">No active claims.</p>
      ) : (
        <ul className="divide-y divide-tone-100">
          {claims.map((claim) => (
            <li key={claim.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{claim.claimer_name}</p>
                {claim.claimer_email && <p className="truncate text-sm text-tone-500">{claim.claimer_email}</p>}
                {isCashFund && claim.amount != null && <p className="text-sm font-medium text-body">{kes(claim.amount)}</p>}
                {claim.message && <p className="mt-1 text-sm text-body">“{claim.message}”</p>}
              </div>
              <Button variant="danger" size="sm" icon={Undo2} className="shrink-0" action={removeClaim} args={[claim.id]}>
                {isCashFund ? 'Remove' : 'Undo'}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </AdminModal>
  );
}
