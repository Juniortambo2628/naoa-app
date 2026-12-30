import { Button, Modal, SegmentedControl } from '@okjt/ui';
import React, { useState } from 'react';
import { ArrowRight, User, Mail, Phone, Users } from 'lucide-react';

const RESOLUTION_OPTIONS = [
    { value: 'skip', label: 'Keep Existing' },
    { value: 'overwrite', label: 'Use New' },
    { value: 'merge', label: 'Merge Fields' },
];

export default function ImportConflictModal({ isOpen, onClose, conflicts, validCount, onConfirm }) {
    const [resolutions, setResolutions] = useState(
        conflicts.map(() => 'skip')
    );

    const handleResolutionChange = (index, value) => {
        const newResolutions = [...resolutions];
        newResolutions[index] = value;
        setResolutions(newResolutions);
    };

    const handleConfirm = () => {
        const resolvedConflicts = conflicts.map((conflict, index) => ({
            ...conflict,
            resolution: resolutions[index]
        }));
        onConfirm(resolvedConflicts);
    };

    if (!isOpen) return null;

    return (
        <Modal
            open
            closeOnBackdrop={false}
            maxWidth="4xl"
            title="Resolve import conflicts"
            description={`${conflicts.length} duplicates found. ${validCount} new guests are ready to import.`}
            onClose={onClose}
            footer={(
                <>
                    <p className="mr-auto text-sm text-soft">
                        Ready to import: <span className="font-semibold text-accent">{validCount + resolutions.filter(r => r !== 'skip').length} guests</span>
                    </p>
                    <Button onClick={onClose}>Cancel</Button>
                    <Button edit variant="secondary" onClick={handleConfirm}>
                        Complete Import <ArrowRight />
                    </Button>
                </>
            )}
        >
            <div className="space-y-6">
                {conflicts.map((conflict, index) => (
                    <div key={index} className="bg-surface rounded-2xl border border-tone-200 overflow-hidden">
                        <div className="grid grid-cols-2 bg-tone-50 border-b border-tone-200">
                            <div className="p-3 text-xs font-bold text-tone-500 text-center border-r border-tone-200">Existing Record</div>
                            <div className="p-3 text-xs font-bold text-accent text-center">New Data (from Excel)</div>
                        </div>
                        
                        <div className="grid grid-cols-2 divide-x divide-tone-200">
                            {/* Existing */}
                            <div className="p-4 space-y-3">
                                <div className="flex items-center gap-2">
                                    <User className="w-4 h-4 text-tone-400" />
                                    <span className="text-sm font-medium text-tone-700">{conflict.existing.name}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Mail className="w-4 h-4 text-tone-400" />
                                    <span className="text-xs text-tone-500">{conflict.existing.email || 'No email'}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Phone className="w-4 h-4 text-tone-400" />
                                    <span className="text-xs text-tone-500">{conflict.existing.phone || 'No phone'}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Users className="w-4 h-4 text-tone-400" />
                                    <span className="text-xs text-tone-500">Plus ones allowed: {conflict.existing.plus_ones_allowed}</span>
                                </div>
                            </div>

                            {/* New */}
                            <div className="p-4 space-y-3 bg-accent/5">
                                <div className="flex items-center gap-2">
                                    <User className={`w-4 h-4 ${conflict.existing.name !== conflict.new.name ? 'text-orange-500 font-bold' : 'text-tone-400'}`} />
                                    <span className={`text-sm font-medium ${conflict.existing.name !== conflict.new.name ? 'text-orange-600' : 'text-tone-700'}`}>
                                        {conflict.new.name}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Mail className={`w-4 h-4 ${conflict.existing.email !== conflict.new.email ? 'text-orange-500 font-bold' : 'text-tone-400'}`} />
                                    <span className={`text-xs ${conflict.existing.email !== conflict.new.email ? 'text-orange-600' : 'text-tone-500'}`}>
                                        {conflict.new.email || 'No email'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Phone className={`w-4 h-4 ${conflict.existing.phone !== conflict.new.phone ? 'text-orange-500 font-bold' : 'text-tone-400'}`} />
                                    <span className={`text-xs ${conflict.existing.phone !== conflict.new.phone ? 'text-orange-600' : 'text-tone-500'}`}>
                                        {conflict.new.phone || 'No phone'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Users className={`w-4 h-4 ${conflict.existing.plus_ones_allowed != conflict.new.plus_ones_allowed ? 'text-orange-500 font-bold' : 'text-tone-400'}`} />
                                    <span className={`text-xs ${conflict.existing.plus_ones_allowed != conflict.new.plus_ones_allowed ? 'text-orange-600' : 'text-tone-500'}`}>
                                        Plus ones allowed: {conflict.new.plus_ones_allowed}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="p-4 bg-tone-50 border-t border-tone-200 flex items-center justify-between">
                            <span className="text-xs font-semibold text-tone-500">Resolution:</span>
                            <SegmentedControl
                                sliding
                                aria-label={`Resolution for ${conflict.existing.name}`}
                                size="sm"
                                options={RESOLUTION_OPTIONS}
                                value={resolutions[index]}
                                onChange={(value) => handleResolutionChange(index, value)}
                            />
                        </div>
                    </div>
                ))}
            </div>
        </Modal>
    );
}
