
export async function register() {
    if (process.env.NEXT_RUNTIME === 'nodejs') {
        // Only import and run on the server side
        const { BridgeManager } = await import('@/lib/matrix/bridge-manager');

        // Start the Background Bridge Service
        // We delay slightly to ensure DB connection is ready
        setTimeout(() => {
            BridgeManager.getInstance().start().catch(console.error);
        }, 5000);
    }
}
