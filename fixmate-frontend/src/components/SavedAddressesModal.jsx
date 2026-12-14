import React, { useState } from 'react'
import { MapPin, Trash2, Navigation, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { fetchWithAuth } from '../api'

export default function SavedAddressesModal({
  addresses,
  selectedAddressId,
  onSelect,
  onClose,
  onAddNew,
  onAddressDeleted,
  onAddressUpdated,
}) {
  const [loadingId, setLoadingId] = useState(null)

  const handleDelete = async (id, e) => {
    e.stopPropagation()
    if (!window.confirm('Are you sure you want to delete this address?')) return

    setLoadingId(id)
    try {
      const { data } = await fetchWithAuth(`/addresses/${id}`, { method: 'DELETE' })
      if (data.success) {
        onAddressDeleted(id)
      }
    } catch (err) {
      alert(err.message || 'Failed to delete address')
    } finally {
      setLoadingId(null)
    }
  }

  const handleSetDefault = async (addr, e) => {
    e.stopPropagation()
    setLoadingId(addr.id)
    try {
      const payload = { ...addr, isDefault: true }
      const { data } = await fetchWithAuth(`/addresses/${addr.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
      if (data.success) {
        onAddressUpdated(data.data)
      }
    } catch (err) {
      alert(err.message || 'Failed to set default address')
    } finally {
      setLoadingId(null)
    }
  }

  return (
    <div
      className="modal-overlay bf-saved"
      role="dialog"
      aria-label="Saved addresses"
      style={{ zIndex: 350 }}
    >
      <section className="modal-content">
        <div className="modal-header">
          <h3>Saved addresses</h3>
          <button className="modal-close" onClick={onClose} aria-label="Close addresses">
            ✕
          </button>
        </div>
        <div className="modal-body">
          {!addresses.length && <p>No addresses saved yet.</p>}
          {addresses.map((addr) => (
            <article key={addr.id}>
              <button
                className="bf-saved-choice"
                onClick={() => {
                  onSelect(addr)
                  onClose()
                }}
              >
                <MapPin size={18} />
                <span>
                  <strong>
                    {[addr.buildingName, addr.street].filter(Boolean).join(', ') || 'Saved address'}
                  </strong>
                  {addr.isDefault ? ' · Default' : ''}
                  <small>{[addr.city, addr.state, addr.zipCode].filter(Boolean).join(', ')}</small>
                  {addr.latitude == null && (
                    <small>
                      <AlertTriangle size={12} /> Set pin on map
                    </small>
                  )}
                </span>
                {String(selectedAddressId) === String(addr.id) && <CheckCircle2 size={18} />}
              </button>
              <div className="flex gap-2">
                {!addr.isDefault && (
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={loadingId != null}
                    onClick={(e) => handleSetDefault(addr, e)}
                  >
                    Set default
                  </button>
                )}
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={loadingId != null}
                  onClick={(e) => handleDelete(addr.id, e)}
                >
                  <Trash2 size={14} />
                  Delete
                </button>
              </div>
            </article>
          ))}
          <button
            className="btn btn-primary btn-block"
            onClick={() => {
              onClose()
              onAddNew()
            }}
          >
            <Navigation size={16} />
            New address
          </button>
        </div>
      </section>
    </div>
  )
}
