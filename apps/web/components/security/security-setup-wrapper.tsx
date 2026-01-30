'use client'

import { useMatrixCore } from '@/components/providers/matrix/core-provider'
import { SecuritySetupDialog } from './security-setup-dialog'

export function SecuritySetupWrapper() {
  const {
    securitySetupPhase,
    securitySetupError,
    hasExistingBackup,
    allowForceReset,
    setSecuritySetupPhase,
    createSecretStorageWithPassphrase,
    createSecretStorageWithGeneratedKey,
    restoreWithRecoveryKey,
    restoreWithPassphrase,
    skipSecuritySetup,
    completeSecuritySetup,
  } = useMatrixCore()

  return (
    <SecuritySetupDialog
      open={securitySetupPhase !== 'idle'}
      phase={securitySetupPhase}
      onPhaseChange={setSecuritySetupPhase}
      onCreateWithPassphrase={createSecretStorageWithPassphrase}
      onCreateWithGeneratedKey={createSecretStorageWithGeneratedKey}
      onRestoreWithRecoveryKey={restoreWithRecoveryKey}
      onRestoreWithPassphrase={restoreWithPassphrase}
      onSkip={skipSecuritySetup}
      onComplete={completeSecuritySetup}
      isExistingBackup={hasExistingBackup}
      allowForceReset={allowForceReset}
      error={securitySetupError}
    />
  )
}
