import { Button, Modal } from '@okjt/ui';
import React, { useState } from 'react';
import { Check } from 'lucide-react';

export default function TableInsertModal({ isOpen, onClose, onInsert }) {
    const [rows, setRows] = useState(3);
    const [cols, setCols] = useState(2);
    const [headers, setHeaders] = useState(['Header 1', 'Header 2']);
    const [data, setData] = useState([
        ['Row 1 Col 1', 'Row 1 Col 2'],
        ['Row 2 Col 1', 'Row 2 Col 2']
    ]);

    const handleRowsChange = (val) => {
        const newRows = Math.max(1, parseInt(val) || 1);
        setRows(newRows);
        
        // Adjust data
        const newData = [...data];
        if (newRows - 1 > data.length) {
            for (let i = data.length; i < newRows - 1; i++) {
                newData.push(new Array(cols).fill(''));
            }
        } else {
            newData.length = Math.max(0, newRows - 1);
        }
        setData(newData);
    };

    const handleColsChange = (val) => {
        const newCols = Math.max(1, parseInt(val) || 1);
        setCols(newCols);
        
        // Adjust headers
        const newHeaders = [...headers];
        if (newCols > headers.length) {
            for (let i = headers.length; i < newCols; i++) {
                newHeaders.push(`Header ${i + 1}`);
            }
        } else {
            newHeaders.length = newCols;
        }
        setHeaders(newHeaders);

        // Adjust data
        const newData = data.map(row => {
            const newRow = [...row];
            if (newCols > row.length) {
                for (let i = row.length; i < newCols; i++) {
                    newRow.push('');
                }
            } else {
                newRow.length = newCols;
            }
            return newRow;
        });
        setData(newData);
    };

    const handleHeaderChange = (idx, val) => {
        const h = [...headers];
        h[idx] = val;
        setHeaders(h);
    };

    const handleDataChange = (r, c, val) => {
        const d = [...data];
        d[r][c] = val;
        setData(d);
    };

    const generateTableHtml = () => {
        let html = '<div class="overflow-x-auto my-4"><table class="w-full border-collapse border border-tone-200 rounded-lg overflow-hidden">';
        
        // Header
        html += '<thead class="bg-tone-50 border-b border-tone-200"><tr>';
        headers.forEach(h => {
            html += `<th class="px-4 py-2 text-left text-sm font-semibold text-tone-700 border-r border-tone-200 last:border-0">${h}</th>`;
        });
        html += '</tr></thead>';

        // Body
        html += '<tbody class="divide-y divide-tone-200">';
        data.forEach(row => {
            html += '<tr>';
            row.forEach(cell => {
                html += `<td class="px-4 py-2 text-sm text-tone-600 border-r border-tone-200 last:border-0">${cell}</td>`;
            });
            html += '</tr>';
        });
        html += '</tbody></table></div>';
        
        return html;
    };

    const handleInsert = () => {
        onInsert(generateTableHtml());
        onClose();
    };

    if (!isOpen) return null;

    return (
        <Modal
            open
            closeOnBackdrop={false}
            maxWidth="4xl"
            title="Table builder"
            onClose={onClose}
            footer={(
                <>
                    <Button onClick={onClose}>Cancel</Button>
                    <Button edit variant="secondary" icon={Check} onClick={handleInsert}>Insert Table</Button>
                </>
            )}
        >
            <div className="space-y-6">
                <div className="grid grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-medium text-tone-700 mb-1">Rows (inc header)</label>
                        <input 
                            type="number" 
                            value={rows} 
                            onChange={(e) => handleRowsChange(e.target.value)}
                            className="w-full px-4 py-2 rounded-xl border border-tone-200 focus:ring-2 focus:ring-accent/10 outline-none"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-tone-700 mb-1">Columns</label>
                        <input 
                            type="number" 
                            value={cols} 
                            onChange={(e) => handleColsChange(e.target.value)}
                            className="w-full px-4 py-2 rounded-xl border border-tone-200 focus:ring-2 focus:ring-accent/10 outline-none"
                        />
                    </div>
                </div>

                <div className="space-y-4">
                    <p className="text-sm font-medium text-tone-600">Table Preview & Data Entry</p>
                    <div className="border border-tone-200 rounded-xl overflow-hidden overflow-x-auto bg-tone-50/30">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-tone-50 border-b border-tone-200">
                                    {headers.map((h, i) => (
                                        <th key={i} className="p-2 border-r border-tone-200 last:border-0">
                                            <input 
                                                type="text" 
                                                value={h} 
                                                onChange={(e) => handleHeaderChange(i, e.target.value)}
                                                className="w-full bg-transparent font-bold text-tone-700 outline-none text-center"
                                            />
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {data.map((row, ri) => (
                                    <tr key={ri} className="border-b border-tone-100 last:border-0 bg-surface">
                                        {row.map((cell, ci) => (
                                            <td key={ci} className="p-2 border-r border-tone-200 last:border-0">
                                                <input 
                                                    type="text" 
                                                    value={cell} 
                                                    onChange={(e) => handleDataChange(ri, ci, e.target.value)}
                                                    className="w-full bg-transparent text-tone-600 outline-none"
                                                />
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </Modal>
    );
}
