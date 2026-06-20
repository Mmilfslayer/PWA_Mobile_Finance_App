import { useState } from 'react'
import { Plus, ArrowDownCircle, ArrowUpCircle, ArrowLeftRight } from 'lucide-react'
import Sheet from '../layout/Sheet'
import TransactionSheet from '../transactions/TransactionSheet'
import TransferSheet from '../transfers/TransferSheet'

export default function QuickAddFab() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeForm, setActiveForm] = useState(null) // 'expense' | 'income' | 'transfer' | null

  function open(form) {
    setMenuOpen(false)
    setActiveForm(form)
  }

  return (
    <>
      <button
        onClick={() => setMenuOpen(true)}
        aria-label="Add"
        className="fixed z-40 right-5 rounded-full flex items-center justify-center shadow-lg active:scale-95 transition-transform"
        style={{
          bottom: 'calc(env(safe-area-inset-bottom) + 76px)',
          width: 56,
          height: 56,
          background: 'linear-gradient(135deg, var(--color-brass-bright), var(--color-brass))',
          boxShadow: '0 6px 20px rgba(201,161,95,0.35)',
        }}
      >
        <Plus size={26} color="var(--color-bg)" strokeWidth={2.5} />
      </button>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Add">
        <div className="px-5 pb-6 space-y-2">
          <MenuRow icon={ArrowDownCircle} label="Expense" color="var(--color-negative)" onClick={() => open('expense')} />
          <MenuRow icon={ArrowUpCircle} label="Income" color="var(--color-positive)" onClick={() => open('income')} />
          <MenuRow icon={ArrowLeftRight} label="Transfer" color="var(--color-brass)" onClick={() => open('transfer')} />
        </div>
      </Sheet>

      <TransactionSheet open={activeForm === 'expense'} onClose={() => setActiveForm(null)} type="expense" />
      <TransactionSheet open={activeForm === 'income'} onClose={() => setActiveForm(null)} type="income" />
      <TransferSheet open={activeForm === 'transfer'} onClose={() => setActiveForm(null)} />
    </>
  )
}

function MenuRow({ icon: Icon, label, color, onClick }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 px-4 py-4 rounded-2xl active:scale-[0.98] transition-transform"
      style={{ background: 'var(--color-surface-raised)' }}
    >
      <Icon size={22} color={color} />
      <span className="text-[15px] font-medium" style={{ color: 'var(--color-text)' }}>
        {label}
      </span>
    </button>
  )
}
