import { useState, useRef } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { QrCode, UserCheck, Users, AlertCircle, CheckCircle, RefreshCw, Square } from 'lucide-react';
import { useCheckinStats } from '../../hooks/useApiHooks';
import { checkinService } from '../../services/api';
import { Button } from '@okjt/ui';
import { EmptyState, AdminPageHero, AdminSummaryCards, useAdminAction } from '@okjt/dashboard';
import Page, { Block } from '../../components/admin/Page';
import EventPicker from '../../components/admin/EventPicker';

export default function CheckInScanner() {
    // Which event the door is for; null is the wedding day.
    const [eventId, setEventId] = useState(null);
    const { data: statsData, refetch: refetchStats } = useCheckinStats(eventId);
    const [scanning, setScanning] = useState(false);
    const [result, setResult] = useState(null);
    const [recentCheckIns, setRecentCheckIns] = useState([]);
    const scannerRef = useRef(null);

    const stats = statsData || { total_expected: 0, checked_in: 0, remaining: 0, percentage: 0 };

    const startScanning = () => {
        setScanning(true);
        setResult(null);

        setTimeout(() => {
            const scanner = new Html5QrcodeScanner('qr-reader', {
                fps: 10,
                qrbox: { width: 250, height: 250 },
                aspectRatio: 1.0
            });

            scanner.render(onScanSuccess, onScanError);
            scannerRef.current = scanner;
        }, 100);
    };

    const stopScanning = () => {
        if (scannerRef.current) {
            scannerRef.current.clear();
        }
        setScanning(false);
    };

    // The result card shows success or failure, so no toasts here.
    // A 2xx is a check-in (the API client unwraps the envelope, so the
    // response holds just { guest }).
    const checkIn = useAdminAction((qrCode) => checkinService.scan({ qr_code: qrCode }, eventId), {
        error: false,
        onSuccess: (res) => {
            const guest = res.data?.guest;
            setResult({ success: true, message: `Welcome, ${guest?.name ?? 'guest'}!`, guest });
            if (guest) setRecentCheckIns(prev => [guest, ...prev.slice(0, 4)]);
            refetchStats();
        },
        onError: (err) => setResult({
            success: false,
            message: err.response?.data?.message || 'Check-in failed',
            guest: err.response?.data?.guest,
        }),
    });

    const onScanSuccess = (decodedText) => {
        stopScanning();
        checkIn.run(decodedText);
    };

    const onScanError = (_error) => {
        // Ignore scan errors (continuous scanning)
    };

    const summaryCards = [
        { label: 'Expected', value: stats.total_expected, icon: Users, color: '#A67B5B' },
        { label: 'Checked In', value: stats.checked_in, icon: UserCheck, color: '#8B9A7D' },
        { label: 'Remaining', value: stats.remaining, icon: AlertCircle, color: '#D4A59A' },
        { label: 'Progress', value: `${stats.percentage}%`, icon: CheckCircle, color: '#C8A68E' },
    ];

    return (
        <Page
            title="At the door"
            actions={[
                scanning
                    ? { id: 'stop-scan', label: 'Stop Scanning', icon: Square, variant: 'danger', onClick: stopScanning }
                    : { id: 'start-scan', label: 'Start Scanning', icon: QrCode, variant: 'secondary', onClick: startScanning },
                { id: 'refresh', readOnly: true, label: 'Refresh Stats', icon: RefreshCw, onClick: () => refetchStats() },
            ]}
            hero={
                <>
                    <AdminPageHero
                        title="Guest Check-In"
                        description={`Total checked in: ${stats.checked_in} / ${stats.total_expected}`}
                        breadcrumb="Check-In"
                    />
                    <EventPicker value={eventId} onChange={(id) => { setEventId(id); setResult(null); setRecentCheckIns([]); }} label="Checking in for" />
                </>
            }
            summary={<AdminSummaryCards cards={summaryCards} columns={4} />}
        >

                <div className="grid grid-cols-1 gap-x-10 gap-y-6 @2xl:grid-cols-2">
                <Block title="QR Scanner">
                    {!scanning ? (
                        <div className="py-8 text-center">
                            <QrCode className="w-16 h-16 mx-auto mb-4 text-tone-300" />
                            <p className="text-tone-500 mb-4">Scan the code on a guest’s invitation to check them in.</p>
                        </div>
                    ) : (
                        <div>
                            <div id="qr-reader" className="rounded-lg overflow-hidden"></div>
                        </div>
                    )}

                    {/* Result Display */}
                    {result && (
                        <div className={`mt-4 p-4 rounded-xl ${result.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                            <div className="flex items-center gap-3">
                                {result.success ? (
                                    <CheckCircle className="w-8 h-8 text-green-500" />
                                ) : (
                                    <AlertCircle className="w-8 h-8 text-red-500" />
                                )}
                                <div>
                                    <p className={`font-medium ${result.success ? 'text-green-700' : 'text-red-700'}`}>
                                        {result.message}
                                    </p>
                                    {result.guest && (
                                        <p className="text-sm text-tone-600">
                                            Table: {result.guest.table?.name || 'Unassigned'}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <Button variant="secondary" fullWidth className="mt-3" onClick={() => { setResult(null); startScanning(); }}>
                                Scan Next Guest
                            </Button>
                        </div>
                    )}
                </Block>

                <Block title="Recent Check-Ins" className="@2xl:!mt-0 @2xl:!border-t-0 @2xl:!pt-0">
                    {recentCheckIns.length === 0 ? (
                        <EmptyState icon={CheckCircle} message="No check-ins yet" />
                    ) : (
                        <div className="space-y-3">
                            {recentCheckIns.map((guest, idx) => (
                                <div key={guest.id || idx} className="flex items-center gap-3 p-3 rounded-lg bg-green-50">
                                    <CheckCircle className="w-5 h-5 text-green-500" />
                                    <div>
                                        <p className="font-medium text-tone-700">{guest.name}</p>
                                        <p className="text-xs text-tone-500">
                                            Table: {guest.table?.name || 'Unassigned'}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </Block>
            </div>
        </Page>
    );
}
