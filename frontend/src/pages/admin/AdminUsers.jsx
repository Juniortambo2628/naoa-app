import { useState } from 'react';
import { Plus, Edit, Trash2, UserCog } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAdminUsers } from '../../hooks/useApiHooks';
import { userService } from '../../services/api';
import useRole from '../../hooks/useRole';
import { ROLES, roleLabel } from '../../utils/roles';
import { useAuth } from '../../context/AuthContext';
import { Badge, Button } from '@okjt/ui';
import { useSearch, useFilteredItems, AdminPageHero, AdminModal, EmptyState, AdminInput, useAdminAction, useRowSelection } from '@okjt/dashboard';
import Page, { PickRow } from '../../components/admin/Page';

const EMPTY_FORM = { name: '', email: '', password: '', role: 'editor' };
const matchesUser = (user, q) => `${user.name} ${user.email}`.toLowerCase().includes(q);

export default function AdminUsers() {
    const { data: users = [], isLoading } = useAdminUsers();
    const { user: currentUser } = useAuth();
    const { isOwner } = useRole();
    const { searchQuery } = useSearch();
    const queryClient = useQueryClient();
    const filtered = useFilteredItems(users, searchQuery, matchesUser);

    const [editing, setEditing] = useState(null); // null = closed, {} = new, user = edit
    const [form, setForm] = useState(EMPTY_FORM);
    const [errors, setErrors] = useState({});

    const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin-users'] });

    const openModal = (user = {}) => {
        setEditing(user);
        setForm({ name: user.name || '', email: user.email || '', password: '', role: user.role || 'editor' });
        setErrors({});
    };

    const saveUser = useAdminAction(() => (editing.id ? userService.update(editing.id, form) : userService.create(form)), {
        role: 'owner',
        key: () => 'save',
        success: () => (editing.id ? 'User Updated' : 'User Added'),
        error: 'Failed to save user',
        onSuccess: () => { setEditing(null); refresh(); },
        // Field-level messages under the inputs (the toast gives the summary).
        onError: (err) => setErrors(err?.response?.data?.errors || {}),
    });
    const saving = saveUser.pending;
    const handleSubmit = (e) => {
        e.preventDefault();
        setErrors({});
        saveUser.run();
    };

    const deleteUser = useAdminAction((user) => userService.delete(user.id), {
        role: 'owner',
        key: (user) => user.id,
        confirm: (user) => `Remove ${user.name}'s admin access?`,
        success: 'User Removed',
        error: 'Failed to delete user',
        onSuccess: refresh,
    });

    const pick = useRowSelection(filtered, (user) => ({
        label: user.name,
        actions: isOwner ? [
            { id: 'edit-user', label: 'Edit', icon: Edit, variant: 'secondary', onClick: () => openModal(user) },
            // Your own account is removed by another owner.
            { id: 'delete-user', label: 'Delete', icon: Trash2, variant: 'danger', action: deleteUser, args: [user], hidden: currentUser?.id === user.id },
        ] : [],
    }));

    const field = (key) => ({
        value: form[key],
        error: errors[key]?.[0],
        onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })),
    });

    return (
        <>
            <Page
                title="People"
                selection={pick.selection}
                actions={isOwner ? [{ id: 'add-user', label: 'Add User', icon: Plus, variant: 'secondary', onClick: () => openModal() }] : []}
                search="Search users…"
                hero={
                    <AdminPageHero
                        title="User Management"
                        description={isOwner ? `${users.length} dashboard users` : `${users.length} dashboard users · only owners can add or change users`}
                        breadcrumb="Users"
                    />
                }
            >
                {filtered.length === 0 ? (
                    <EmptyState icon={UserCog} message="No users yet" searchQuery={searchQuery} loading={isLoading} action={{ label: 'Add a user', onClick: () => openModal() }} />
                ) : (
                    <ul className="divide-y divide-tone-100">
                        {filtered.map((user) => (
                            <PickRow
                                key={user.id}
                                picked={pick.table.selectedId === user.id}
                                onPick={isOwner ? () => pick.table.onSelect(pick.table.selectedId === user.id ? null : user.id) : undefined}
                                className="items-center"
                                title={<>{user.name} {currentUser?.id === user.id && <span className="text-xs font-normal text-tone-500">(You)</span>}</>}
                                leading={(
                                    <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent/10 font-semibold text-accent">
                                        {user.name?.charAt(0)?.toUpperCase()}
                                    </span>
                                )}
                                trailing={<Badge mark={false}>{roleLabel(user.role)}</Badge>}
                            >
                                <p className="truncate text-sm text-tone-500">{user.email}</p>
                            </PickRow>
                        ))}
                    </ul>
                )}
            </Page>

            <AdminModal isOpen={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit User' : 'Add User'}>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <AdminInput label="Name" required {...field('name')} />
                    <AdminInput label="Email" type="email" required {...field('email')} />
                    <AdminInput
                        label={editing?.id ? 'New Password (leave blank to keep current)' : 'Password'}
                        type="password"
                        minLength={8}
                        required={!editing?.id}
                        autoComplete="new-password"
                        {...field('password')}
                    />
                    <div>
                        <label htmlFor="user-role" className="block text-sm font-medium text-tone-600 mb-1">Role</label>
                        <select id="user-role" value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                            className="w-full px-4 py-2 rounded-lg border border-tone-200 bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent">
                            {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label} — {r.description}</option>)}
                        </select>
                        {errors.role?.[0] && <p className="text-red-500 text-xs mt-1">{errors.role[0]}</p>}
                    </div>
                    <Button type="submit" variant="secondary" fullWidth loading={saving}>
                        {saving ? 'Saving...' : 'Save User'}
                    </Button>
                </form>
            </AdminModal>

        </>
    );
}
