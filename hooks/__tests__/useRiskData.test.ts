import { renderHook, waitFor, act } from '@testing-library/react';
import { useRiskData } from '../useRiskData';

global.fetch = jest.fn();

describe('useRiskData() Hook', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    const mockServices = [{ slug: 'whatsapp', name: 'WhatsApp', exodus: true, url: '', logo: '' }];

    it('should initially return empty data and loading true', async () => {
        // Return unresolved promise simply to test initial state
        (global.fetch as jest.Mock).mockImplementation(() => new Promise(() => { }));

        const { result } = renderHook(() => useRiskData(mockServices));

        expect(result.current.loading).toBe(true);
        expect(result.current.manualData).toEqual({});
        expect(result.current.quickRiskCache).toEqual({});
        expect(result.current.quickRiskScoreCache).toEqual({});
        expect(result.current.breachData).toEqual({});
    });

    it('should read the risk fields from the services, without one request per fiche', async () => {
        (global.fetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => ({}) });
        const services = [{ ...mockServices[0], sanctioned_by_cnil: true, outside_eu_storage: false }];

        const { result } = renderHook(() => useRiskData(services));

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        expect(result.current.manualData['whatsapp']).toEqual({ sanctioned_by_cnil: true, outside_eu_storage: false });
        expect((global.fetch as jest.Mock).mock.calls).toEqual([['/data/compare/breach-mapping.json']]);
    });

    it('should handle fetch errors gracefully', async () => {
        const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
        (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

        let result: any;
        await act(async () => {
            const hook = renderHook(() => useRiskData(mockServices));
            result = hook.result;
        });

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        expect(result.current.breachData).toEqual({});
        consoleSpy.mockRestore();
    });
});
