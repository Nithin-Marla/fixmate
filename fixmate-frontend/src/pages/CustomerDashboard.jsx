import React, { useEffect, useRef, useState } from 'react'
import { MapPin, Search, Siren, CalendarDays, ChevronLeft, ChevronRight, Plus, Navigation, Star, ShieldCheck, X, Briefcase, CheckCircle2, User, Wallet, BadgeCheck, Locate, AlertTriangle, Pencil } from 'lucide-react'
import { API_URL, fetchWithAuth } from '../api'
import { getBrowserPosition } from '../utils/location'
import { getStoredLocation, saveStoredLocation } from '../utils/locationStorage'
import LocationModal from '../components/LocationModal'
import MapSelector from '../components/MapSelector'
import { reverseGeocode } from '../utils/reverseGeocode'
import CustomerHome, { Artwork, BookingRow } from '../components/CustomerHome'
import {resolveService} from '../utils/serviceGroups'
import Modal from '../components/ui/Modal'
import BookingTracking from '../components/BookingTracking'
import Avatar from '../components/ui/Avatar'
import { RatingStars, RatingDistribution } from '../components/ui/RatingStars'
import Stepper from '../components/ui/Stepper'
import MobileNav from '../components/ui/MobileNav'
import { MOBILE_NAV_ICONS } from '../components/ui/navIcons'
import { SkeletonList } from '../components/ui/Skeleton'
import SavedAddressesModal from '../components/SavedAddressesModal'
import './Dashboard.css'
import './AddressCards.css'

const emptyAddress = {
  buildingName: '', street: '', city: '', state: '', zipCode: '', country: 'India',
  latitude: '', longitude: ''
};

/** True when an address has usable map coordinates (not null and not 0,0). */
const hasCoordinates = (addr) =>
  addr != null &&
  addr.latitude != null && addr.longitude != null &&
  Number.isFinite(Number(addr.latitude)) && Number.isFinite(Number(addr.longitude)) &&
  !(Number(addr.latitude) === 0 && Number(addr.longitude) === 0)

/** First line of an address: building/house number and street. */
const addressLabel = (addr) =>
  addr ? [addr.buildingName, addr.street].filter(Boolean).join(', ') : ''

/** Second line of an address: city, state and PIN code with correct spacing. */
const addressDetails = (addr) => {
  if (!addr) return ''
  const statePin = [addr.state, addr.zipCode].filter(Boolean).join(' ')
  return [addr.city, statePin].filter(Boolean).join(', ')
}

/** True when a saved address and a picked location are the same point (~60 m). */
const sameSpot = (addr, loc) => {
  if (!hasCoordinates(addr) || loc == null) return false
  if(loc.addressId!=null)return String(loc.addressId)===String(addr.id)
  const lat = Number(loc.latitude)
  const lng = Number(loc.longitude)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false
  return Math.abs(Number(addr.latitude) - lat) < 0.0006 && Math.abs(Number(addr.longitude) - lng) < 0.0006
}

/** Build address fields from a picked map location. */
const addressFromLocation = (loc) => {
  const formatted = String(loc.formattedAddress || '')
  const parts = formatted.split(',').map((part) => part.trim()).filter(Boolean)
  const pin = (formatted.match(/\b(\d{6})\b/) || [])[1] || loc.zipCode || ''
  return {
    buildingName: loc.buildingName || '',
    street: loc.street || loc.name || parts[0] || 'Selected location',
    city: loc.city || '',
    state: loc.state || '',
    zipCode: String(pin),
    country: loc.country || 'India'
  }
}

const BOOKING_STEPS = [
  { label: 'Service' }, { label: 'Location' }, { label: 'Schedule' },
  { label: 'Partners' }, { label: 'Confirm' }
];

/**
 * Format a timestamp into a human-readable relative time string.
 * e.g. "5 min ago", "2 hrs ago", "1 day ago"
 */
function formatLastActive(timestamp) {
  if (!timestamp) return 'Unknown'
  const diff = Date.now() - new Date(timestamp).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} hr${hrs === 1 ? '' : 's'} ago`
  const days = Math.floor(hrs / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}

/**
 * Format distance for display.
 * < 1 km → "450 m", >= 1 km → "1.2 km"
 */
function formatDistance(km) {
  if (km == null) return ''
  if (km < 1) return `${Math.round(km * 1000)} m`
  return `${Math.round(km * 10) / 10} km`
}

export default function CustomerDashboard() {
  const [user] = useState(() => JSON.parse(localStorage.getItem('user')));
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [mobileNav, setMobileNav] = useState('home');

  // ── Location state (synced with Navbar via localStorage + events) ──
  const [customerLocation, setCustomerLocation] = useState(() => getStoredLocation());

  // New Booking State
  const [showModal, setShowModal] = useState(false);
  const [bookingType, setBookingType] = useState('scheduled');
  const [bookingStep, setBookingStep] = useState(0);
  const [bookingLocationModalOpen, setBookingLocationModalOpen] = useState(false);
  const [categories, setCategories] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedAddress, setSelectedAddress] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [notes, setNotes] = useState('');
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addressForm, setAddressForm] = useState(emptyAddress);
  const [locating, setLocating] = useState(false);
  const [showAddressManager, setShowAddressManager] = useState(false);
  const [categoryError,setCategoryError]=useState(false)
  const [listError,setListError]=useState(false)
  const [preparing,setPreparing]=useState(false)
  const opening=useRef(0)
  const streamGeneration=useRef(0)
  const bookingRequest=useRef(0)
  // Location flow
  const [confirmedLocation, setConfirmedLocation] = useState(null)
  // Address that needs a map pin (saved address without coordinates)
  const [addressMapTarget, setAddressMapTarget] = useState(null)
  // Map picker for the "new address" form
  const [addressFormMapOpen, setAddressFormMapOpen] = useState(false);

  // Search flow
  const [searching, setSearching] = useState(false);
  const [foundPartners, setFoundPartners] = useState([]);
  const [liveStreamActive, setLiveStreamActive] = useState(false);
  const liveStreamRef = useRef(null);
  const [searchEmpty, setSearchEmpty] = useState(false);
  const [searchEmptyMessage, setSearchEmptyMessage] = useState('');
  const [lastSearchLocation, setLastSearchLocation] = useState(null);
  const [selectedPartner, setSelectedPartner] = useState(null);
  const [savingBooking, setSavingBooking] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState('');

  // View Profile
  const [profilePartner, setProfilePartner] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [showAllReviews, setShowAllReviews] = useState(false);

  // Booking details modal
  const [detailsBooking, setDetailsBooking] = useState(null);

  const bookingsRef = useRef(null);

  // ── Listen for location changes from Navbar ──
  useEffect(() => {
    const handleLocationChange = (e) => {
      const loc = e.detail
      setCustomerLocation(loc)
      // Also sync the confirmed location inside the modal
      if (loc && loc.latitude && loc.longitude) {
        setConfirmedLocation({ latitude: loc.latitude, longitude: loc.longitude })
      }
    }
    const handleLocationCleared = () => {
      setCustomerLocation(null)
      setConfirmedLocation(null)
    }
    window.addEventListener('fixmate-location-changed', handleLocationChange)
    window.addEventListener('fixmate-location-cleared', handleLocationCleared)
    return () => {
      window.removeEventListener('fixmate-location-changed', handleLocationChange)
      window.removeEventListener('fixmate-location-cleared', handleLocationCleared)
    }
  }, [])

  // ── Sync confirmed location from stored location on mount ──
  useEffect(() => {
    const stored = getStoredLocation()
    if (stored && stored.latitude && stored.longitude) {
      setConfirmedLocation({ latitude: stored.latitude, longitude: stored.longitude })
    }
  }, [])

  // ── Ref to hold latest openBookingModal (avoids TDZ in minified builds) ──
  const openBookingModalRef = useRef(null);

  // ── Listen for smart search selection from Navbar ──
  useEffect(() => {
    const handleSearchSelect = (e) => {
      const { entry, categoryName } = e.detail
      if (!entry) return

      // Find the matching category from loaded categories
      const matchCat=resolveService(categories,categoryName,entry.name)
      if (openBookingModalRef.current) {
        if (matchCat) {
          openBookingModalRef.current('scheduled', String(matchCat.id))
        } else {
          openBookingModalRef.current('scheduled')
        }
      }


    }
    window.addEventListener('fixmate-search-select', handleSearchSelect)
    const pending = sessionStorage.getItem('fixmate-booking-category')
    if (pending && categories.length) {
      sessionStorage.removeItem('fixmate-booking-category')
      const name=sessionStorage.getItem('fixmate-booking-term')
      sessionStorage.removeItem('fixmate-booking-term')
      handleSearchSelect({detail:{entry:{name},categoryName:pending}})
    }
    return () => window.removeEventListener('fixmate-search-select', handleSearchSelect)
  }, [categories])

  useEffect(() => {
    loadBookings();
    loadCategories();
    const refresh=()=>{if(!document.hidden && localStorage.getItem('token'))loadBookings()}
    const timer=setInterval(refresh,20000)
    document.addEventListener('visibilitychange',refresh)
    return () => {closeLiveStream();clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
  }, []);

  const loadBookings = async () => {
    const request=++bookingRequest.current
    try {
      const { data } = await fetchWithAuth('/bookings/customer');
      if(request!==bookingRequest.current)return
      if(!data.success)throw new Error('Bookings unavailable')
      setListError(false)
      setBookings(data.data)
      setDetailsBooking(current=>current?data.data.find(b=>b.id===current.id)||current:null)
    } catch {
      if(request===bookingRequest.current)setListError(true)
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    setCategoryError(false)
    try {
      const { data } = await fetchWithAuth('/categories');
      if (data.success && data.data?.length) setCategories(data.data); else setCategoryError(true);
    } catch {
      setCategoryError(true)
    }
  };

  function closeLiveStream() {
    streamGeneration.current++
    if (liveStreamRef.current) {
      liveStreamRef.current.close();
      liveStreamRef.current = null;
    }
    setLiveStreamActive(false);
  };

  const openLiveStream = async (categoryId, location) => {
    closeLiveStream();
    const generation=streamGeneration.current
    try {
      const { data } = await fetchWithAuth('/search/nearby/stream', {
        method: 'POST',
        body: JSON.stringify({
          categoryId,
          latitude: location.latitude,
          longitude: location.longitude
        })
      });
      if (generation!==streamGeneration.current || !data.success || !data.data?.url) return;
      const es = new EventSource(`${API_URL}${data.data.url}`);
      liveStreamRef.current = es;
      es.onopen=()=>setLiveStreamActive(true);
      es.addEventListener('partners', (e) => {
        const list = JSON.parse(e.data);
        setFoundPartners(list);
        setSearchEmpty(list.length === 0);
        setSearchEmptyMessage(
          list.length === 0
            ? 'Live update: all nearby partners just went offline or moved out of range. They will reappear here automatically if they come back.'
            : ''
        );
      });
      es.onerror = () => {
        es.close();
        if (liveStreamRef.current === es) liveStreamRef.current = null;
        setLiveStreamActive(false);
      };
    } catch (err) {
      console.error('Live updates unavailable', err.message);
      setLiveStreamActive(false);
    }
  };

  function resetBookingModal() {
    closeLiveStream();
    setBookingError('');
    setBookingSuccess('');
    setSearching(false);
    setFoundPartners([]);
    setSearchEmpty(false);
    setSearchEmptyMessage('');
    setLastSearchLocation(null);
    setSelectedPartner(null);
    setNotes('');
    setScheduledDate('');
    setSelectedCategory('');
    setSelectedAddress('');
    setAddressForm(emptyAddress);
    setShowAddressForm(false);
    setAddressFormMapOpen(false);
    setAddressMapTarget(null);
    setBookingStep(0);
  };

  async function openBookingModal(type = 'scheduled', categoryId = '') {
    setBookingType(type);
    setShowModal(true);
    resetBookingModal();
    const request=++opening.current
    setPreparing(true)
    const prefs=JSON.parse(localStorage.getItem('fixmate-pref-'+(user.id??user.email))||'{}')
    if(type==='scheduled')setNotes(prefs.note||'')
    if(categoryId){setSelectedCategory(String(categoryId));setBookingStep(1)}
    const loc=getStoredLocation()
    setConfirmedLocation(hasCoordinates(loc)?loc:null)
    try {
      const {data}=await fetchWithAuth('/addresses')
      if(request!==opening.current)return
      if(!data.success)throw new Error('Could not load saved addresses')
      const list=data.data||[]
      setAddresses(list)
      const preferred=hasCoordinates(loc)?list.find(a=>sameSpot(a,loc)):list.find(a=>a.isDefault&&hasCoordinates(a))||list.find(hasCoordinates)
      if(preferred)selectAddress(preferred)
    }catch(err){
      if(request===opening.current){setAddresses([]);setBookingError(err.message)}
    }finally{if(request===opening.current)setPreparing(false)}
  }

  // Keep the ref pointing to the latest openBookingModal
  openBookingModalRef.current = openBookingModal;

  const openPartnerProfile = async (partner, e) => {
    if (e) e.stopPropagation();
    setProfilePartner(partner);
    setProfileData(null);
    setProfileError('');
    setShowAllReviews(false);
    setProfileLoading(true);
    try {
      const category = categories.find((c) => c.id === Number(selectedCategory));
      const resolved = resolveLocation();
      const params = new URLSearchParams();
      if (category) params.set('categoryName', category.name);
      if (resolved && resolved.location) {
        params.set('latitude', resolved.location.latitude);
        params.set('longitude', resolved.location.longitude);
      }
      const qs = params.toString();
      const { data } = await fetchWithAuth(`/partners/${partner.userId}/profile${qs ? `?${qs}` : ''}`);
      if (data.success) setProfileData(data.data);
      else setProfileError(data.message || 'Unable to load partner profile. Please try again.');
    } catch (err) {
      setProfileError(err.message || 'Unable to load partner profile. Please try again.');
    } finally {
      setProfileLoading(false);
    }
  };

  const closePartnerProfile = () => {
    setProfilePartner(null);
    setProfileData(null);
    setProfileError('');
    setShowAllReviews(false);
  };

  const useMyLocationForAddress = async () => {
    setLocating(true);
    const res = await getBrowserPosition();
    if (res.success) {
      const geo = await reverseGeocode(res.coords.latitude, res.coords.longitude);
      setAddressForm((prev) => ({
        ...prev,
        buildingName: geo.buildingName || prev.buildingName,
        street: geo.street || prev.street,
        city: geo.city || prev.city,
        state: geo.state || prev.state,
        zipCode: geo.zipCode || prev.zipCode,
        country: geo.country || prev.country,
        latitude: String(res.coords.latitude),
        longitude: String(res.coords.longitude)
      }));
    } else {
      setBookingError(res.error);
    }
    setLocating(false);
  };

  /**
   * Resolve the booking location.
   * Order: confirmed map/address location, then the selected saved address,
   * then the location stored for the session. Returns null when nothing has
   * usable coordinates.
   */
  const resolveLocation = () => {
    if (confirmedLocation && Number.isFinite(Number(confirmedLocation.latitude)) && Number.isFinite(Number(confirmedLocation.longitude))) {
      return { location: confirmedLocation, source: 'confirmed' };
    }
    const picked = addresses.find((a) => String(a.id) === String(selectedAddress));
    if (hasCoordinates(picked)) {
      return {
        location: { latitude: Number(picked.latitude), longitude: Number(picked.longitude), addressId: picked.id },
        source: 'address'
      };
    }
    const stored = getStoredLocation();
    if (stored && Number.isFinite(Number(stored.latitude)) && Number.isFinite(Number(stored.longitude))) {
      return { location: stored, source: 'stored' };
    }
    return null;
  };

  /** Select a saved address and confirm its coordinates for the booking. */
  const selectAddress = (addr) => {
    if (!addr) return;
    setBookingError('');
    setSelectedAddress(String(addr.id));
    if (hasCoordinates(addr)) {
      setConfirmedLocation({
        latitude: Number(addr.latitude),
        longitude: Number(addr.longitude),
        addressId: addr.id,
        name: addressLabel(addr) || 'Saved address',
        formattedAddress: [addressLabel(addr), addressDetails(addr)].filter(Boolean).join(', ')
      });
      return;
    }
    // Address has no coordinates: ask the user to place it on the map.
    setAddressMapTarget(addr);
  };

  /** Find a saved address at the same point as a picked location. */
  const findAddressAtLocation = (loc) => addresses.find((a) => sameSpot(a, loc));

  /**
   * Make sure the booking has a saved address for this location.
   * Uses an existing address at the same point, otherwise saves the picked
   * location as a new address so `addressId` can be sent with the booking.
   */
  const ensureAddressForLocation = async (loc) => {
    if (!loc) return null;
    const latitude = Number(loc.latitude);
    const longitude = Number(loc.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    const existing = findAddressAtLocation(loc);
    if (existing) {
      selectAddress(existing);
      return existing;
    }
    try {
      const { data } = await fetchWithAuth('/addresses', {
        method: 'POST',
        body: JSON.stringify({
          ...addressFromLocation(loc),
          isDefault: addresses.length === 0,
          latitude,
          longitude
        })
      });
      if (!data.success) {
        setBookingError(data.message || 'Could not save this location as an address. Please add an address.');
        return null;
      }
      const saved = data.data;
      setAddresses((prev) => [...prev, saved]);
      setSelectedAddress(String(saved.id));
      setConfirmedLocation({
        latitude,
        longitude,
        addressId: saved.id,
        name: addressLabel(saved) || loc.name || 'Selected location',
        formattedAddress: loc.formattedAddress || [addressLabel(saved), addressDetails(saved)].filter(Boolean).join(', ')
      });
      return saved;
    } catch (err) {
      setBookingError(err.message || 'Could not save this location as an address.');
      return null;
    }
  };

  /** Use a location picked in the booking location dialog. */
  const applyBookingLocation = (loc) => {
    if (!loc) return;
    setBookingError('');
    const latitude = Number(loc.latitude);
    const longitude = Number(loc.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      setBookingError('That address has no map location. Please choose it on the map.');
      return;
    }
    setConfirmedLocation({
      latitude,
      longitude,
      name: loc.name || 'Selected location',
      formattedAddress: loc.formattedAddress || ''
    });
    setSelectedAddress('');
    const existing=findAddressAtLocation(loc);if(existing)selectAddress(existing);
  };

  /** Save a pin for a saved address that had no coordinates. */
  const handleSaveAddressCoordinates = async (addr, loc) => {
    setAddressMapTarget(null);
    if (!addr || !loc) return;
    try {
      const { data } = await fetchWithAuth(`/addresses/${addr.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          buildingName: addr.buildingName,
          street: loc.street || addr.street,
          city: loc.city || addr.city,
          state: loc.state || addr.state,
          zipCode: loc.zipCode || addr.zipCode,
          country: loc.country || addr.country || 'India',
          isDefault: !!addr.isDefault,
          latitude: loc.latitude,
          longitude: loc.longitude
        })
      });
      if (data.success) {
        handleAddressUpdated(data.data);
        setSelectedAddress(String(data.data.id));
        setConfirmedLocation({
          latitude: Number(data.data.latitude),
          longitude: Number(data.data.longitude),
          addressId: data.data.id,
          name: addressLabel(data.data) || 'Saved address',
          formattedAddress: [addressLabel(data.data), addressDetails(data.data)].filter(Boolean).join(', ')
        });
      } else {
        setBookingError(data.message || 'Could not save the location for this address.');
      }
    } catch (err) {
      setBookingError(err.message || 'Could not save the location for this address.');
    }
  };

  // ── Nearby partners search ──
  const handleFindPartners = async (e) => {
    e.preventDefault();
    if(!(new Date(scheduledDate).getTime()>Date.now())){setBookingError('Choose a future date and time.');return}
    setBookingError('');
    setBookingSuccess('');
    setFoundPartners([]);
    setSearchEmpty(false);
    setSelectedPartner(null);

    const category = categories.find((c) => c.id === Number(selectedCategory));
    if (!category) {
      setBookingError('Please select a service category first.');
      return;
    }
    const resolved = resolveLocation();
    if (!resolved) {
      setBookingError('Please set your location before searching for nearby service partners.');
      return;
    }

    const current=opening.current
    setSearching(true);
    try {
      setLastSearchLocation(resolved.location);
      const { data } = await fetchWithAuth(
        `/search/nearby?categoryId=${category.id}&latitude=${resolved.location.latitude}&longitude=${resolved.location.longitude}`
      );
      if(current!==opening.current)return
      if (data.success) {
        setFoundPartners(data.data);
        if (data.data.length === 0) {
          setSearchEmpty(true);
          setSearchEmptyMessage(data.message || '');
        }
        openLiveStream(category.id, resolved.location);
        setBookingStep(3);
      } else {
        setBookingError(data.message || 'No nearby service partners available.');
      }
    } catch (err) {
      setBookingError(err.message);
    } finally {
      setSearching(false);
    }
  };

  // ── Create booking ──
  const handleCreateBooking = async (partner, override) => {
    setBookingError('');
    setBookingSuccess('');
    setSavingBooking(true);
    try {
      const isEmergency = bookingType === 'emergency';
      if(!isEmergency&&!(new Date(scheduledDate).getTime()>Date.now())){setBookingError('Please choose a future time.');return}
      const addressId = Number(override?.id??selectedAddress);
      if (!Number.isFinite(addressId) || addressId <= 0) {
        setBookingError('Please select a service address before booking.');
        setSavingBooking(false);
        return;
      }
      const resolved = resolveLocation();
      if (!resolved) {
        setBookingError('Please set your location before booking a service partner.');
        setSavingBooking(false);
        return;
      }
      const loc = resolved.location;

      const { data } = await fetchWithAuth(isEmergency ? '/bookings/emergency' : '/bookings', {
        method: 'POST',
        body: JSON.stringify(isEmergency
          ? {
              categoryId: Number(selectedCategory),
              addressId,
              notes,
              customerLatitude: loc.latitude,
              customerLongitude: loc.longitude
            }
          : {
              partnerId: partner ? Number(partner.userId) : Number(selectedPartner.userId),
              categoryId: Number(selectedCategory),
              addressId,
              scheduledDate,
              notes,
              customerLatitude: loc.latitude,
              customerLongitude: loc.longitude
            })
      });

      if (data.success) {
        const assigned = data.data?.partnerName || 'Your professional';
        const bookedAddress=override||addresses.find(a=>String(a.id)===selectedAddress)
        if(hasCoordinates(bookedAddress)){
          const location={addressId:bookedAddress.id,latitude:Number(bookedAddress.latitude),longitude:Number(bookedAddress.longitude),name:addressLabel(bookedAddress)||'Service address',formattedAddress:addressDetails(bookedAddress)}
          window.dispatchEvent(new CustomEvent('fixmate-location-changed',{detail:location}))
          try{saveStoredLocation(location)}catch{/* Storage may be disabled. Booking succeeded. */}
        }
        if (isEmergency) {
          setBookingSuccess(`✅ Emergency booking created\n${assigned} has been notified.`);
        } else {
          setBookingSuccess(`✅ Booking created successfully\nYour request has been sent to ${assigned}.`);
        }
        setTimeout(() => {
          setShowModal(false);
          resetBookingModal();
          setActiveTab("all"); loadBookings();
        }, 1800);
      } else {
        setBookingError(data.message || 'Failed to create booking');
      }
    } catch (err) {
      setBookingError(err.message);
    } finally {
      setSavingBooking(false);
    }
  };

  const handleEmergencyBooking = async (e) => {
    e.preventDefault();
    setBookingError('');
    setBookingSuccess('');
    setSearching(true);
    try {
      const address=selectedAddress?addresses.find(a=>String(a.id)===selectedAddress):hasCoordinates(confirmedLocation)&&await ensureAddressForLocation(confirmedLocation)
      if(!hasCoordinates(address)){setBookingError('Confirm your location on the map before booking.');return}
      await handleCreateBooking(undefined,address);
    } finally {
      setSearching(false);
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      const { data } = await fetchWithAuth('/addresses', {
        method: 'POST',
        body: JSON.stringify({
          ...addressForm,
          isDefault: true,
          latitude: addressForm.latitude ? parseFloat(addressForm.latitude) : null,
          longitude: addressForm.longitude ? parseFloat(addressForm.longitude) : null
        })
      });
      if (data.success) {
        const addr = data.data;
        setAddresses((prev) => [...prev, addr]);
        setSelectedAddress(String(addr.id));
        if (hasCoordinates(addr)) {
          setConfirmedLocation({
            latitude: Number(addr.latitude),
            longitude: Number(addr.longitude),
            addressId: addr.id,
            name: addressLabel(addr) || 'Saved address',
            formattedAddress: [addressLabel(addr), addressDetails(addr)].filter(Boolean).join(', ')
          });
        } else {
          // New address without a pin: let the user place it right away.
          setAddressMapTarget(addr);
        }
        setAddressForm(emptyAddress);
        setShowAddressForm(false);
      } else {
        setBookingError(data.message || 'Failed to add address');
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const handleAddressDeleted = (id) => {
    setAddresses((prev) => prev.filter(a => String(a.id) !== String(id)));
    if (String(selectedAddress) === String(id)) {
      setSelectedAddress('');
    }
  };

  const handleAddressUpdated = (updatedAddr) => {
    setAddresses((prev) => {
      // If the updated address is set as default, unset others locally
      if (updatedAddr.isDefault) {
        return prev.map(a => 
          String(a.id) === String(updatedAddr.id) 
            ? updatedAddr 
            : { ...a, isDefault: false }
        );
      }
      return prev.map(a => String(a.id) === String(updatedAddr.id) ? updatedAddr : a);
    });
  };

  const upcomingBookings = bookings.filter((b) => ['PENDING', 'ACCEPTED'].includes(b.status));
  const activeBookings = bookings.filter((b) => ['ON_WAY', 'ARRIVED', 'IN_PROGRESS'].includes(b.status));
  const completedBookings = bookings.filter((b) => ['COMPLETED','PAYMENT_PENDING'].includes(b.status));
  const cancelledBookings = bookings.filter((b) => b.status === 'CANCELLED');
  const displayedBookings = activeTab === 'upcoming' ? upcomingBookings
    : activeTab === 'active' ? activeBookings
    : activeTab === 'completed' ? completedBookings
    : activeTab === 'cancelled' ? cancelledBookings
    : bookings;

  // ── Split partners into online and offline ──
  const [sort,setSort]=useState('Nearest')
  const sortedPartners=[...foundPartners].sort((a,b)=>{
    if(sort==='Lowest rate')return (a.hourlyRate??Infinity)-(b.hourlyRate??Infinity)
    if(sort==='Top rated')return (b.smartServiceScore??-1)-(a.smartServiceScore??-1)
    return (a.distanceKm??Infinity)-(b.distanceKm??Infinity)
  })
  const onlinePartners = sortedPartners.filter((p) => p.active);
  const offlinePartners = sortedPartners.filter((p) => !p.active);

  const mobileNavigate = (id) => {
    setMobileNav(id);
    if (id === 'home') window.scrollTo({ top: 0, behavior: 'smooth' });
    else if (id === 'bookings') bookingsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else if (id === 'book') openBookingModal();
  };

  const [confirming,setConfirming]=useState(false)
  const goNext = async () => {
    setBookingError('');
    if (bookingStep === 0 && !selectedCategory) {
      setBookingError('Please select a service category.');
      return;
    }
    if (bookingStep === 1) {
      if (!selectedAddress) {
        // A location picked on the map is not a saved address yet: save it now.
        if (!hasCoordinates(confirmedLocation)) {
          setBookingError('Please select or add a service address.');
          return;
        }
        setConfirming(true);const saved = await ensureAddressForLocation(confirmedLocation);setConfirming(false);
        if (!saved) return;
      } else {
        const picked = addresses.find((a) => String(a.id) === String(selectedAddress));
        if (!hasCoordinates(picked)) {
          setBookingError('This address has no map location yet. Tap "Set on map" to place the pin.');
          return;
        }
      }
    }
    if (bookingStep === 2 && bookingType === 'scheduled' && !scheduledDate) {
      setBookingError('Please choose a date and time for your booking.');
      return;
    }
    setBookingStep((s) => Math.min(s + 1, BOOKING_STEPS.length - 1));
  };

  const goBack = () => {
    setBookingError('');
    closeLiveStream();
    setBookingStep((s) => Math.max(s - 1, 0));
  };

  // ── Enhanced partner card component ──
  const renderPartnerCard = (p, isSelected, onSelect, isOffline = false) => (
    <div
      key={p.userId}
      className={`partner-card ${isSelected ? 'partner-card-selected' : ''} ${isOffline ? 'partner-card-offline' : ''}`}
      onClick={() => onSelect(p)}
    >
      {/* Status indicator dot */}
      <div className={`partner-status-dot ${p.active ? 'partner-status-dot-online' : 'partner-status-dot-offline'}`} />

      <Avatar name={`${p.firstName || ''} ${p.lastName || ''}`} size="lg" />
      <div className="partner-card-info">
        <div className="partner-card-name">
          {p.firstName} {p.lastName}
          {p.kycStatus === 'APPROVED' && (
            <BadgeCheck size={16} className="verified-badge" aria-label="KYC verified" />
          )}
          {p.matchScore != null && p.matchScore > 0 && (
            <span className="match-score-pill" title={p.matchReasons?.join(', ') || ''}>
              {p.matchScore}% Match
            </span>
          )}
          {p.smartServiceScore != null && (
            <span className="rating-pill">
              <Star size={12} /> {Number(p.smartServiceScore).toFixed(1)}
            </span>
          )}
        </div>

        {p.matchReasons && p.matchReasons.length > 0 && (
          <div className="partner-match-reasons">
            {p.matchReasons.slice(0, 3).map((reason, i) => (
              <span key={i} className="match-reason-tag">✓ {reason}</span>
            ))}
          </div>
        )}

        <div className="partner-card-meta">
          <span className="partner-meta-item">
            <MapPin size={12} /> {formatDistance(p.distanceKm)}
          </span>
          {p.hourlyRate != null && (
            <span className="partner-meta-item">
              ₹{p.hourlyRate}/hr
            </span>
          )}
          {p.totalBookings > 0 && (
            <span className="partner-meta-item">
              <Briefcase size={12} /> {p.totalBookings} jobs
            </span>
          )}
          {p.experienceYears ? (
            <span className="partner-meta-item">
              {p.experienceYears}yr{p.experienceYears === 1 ? '' : 's'} exp
            </span>
          ) : null}
        </div>

        <div className="partner-card-badges">
          {p.active ? (
            <span className="status-badge status-online">
              <span className="dot dot-green" /> {p.available ? 'Available Now' : 'Online'}
            </span>
          ) : (
            <span className="status-badge status-offline">
              <span className="dot dot-gray" /> Last active {formatLastActive(p.lastLocationUpdate)}
            </span>
          )}
          {p.emergencyAvailable && <span className="status-badge status-emergency">🚨 Emergency</span>}
          {p.serviceCategory && <span className="status-badge status-pending">{p.serviceCategory}</span>}
          {p.kycStatus === 'APPROVED' && <span className="status-badge status-kyc">KYC ✓</span>}
          {p.totalBookings >= 100 && <span className="status-badge status-kyc">🏆 100+ Jobs</span>}
          {p.smartServiceScore >= 4.5 && <span className="status-badge status-kyc">⭐ Top Rated</span>}
        </div>
      </div>
      <div className="partner-card-actions">
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={(e) => openPartnerProfile(p, e)}
        >
          <User size={14} /> View Profile
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={(e) => { e.stopPropagation(); setSelectedPartner(p); setBookingStep(4); }}
        >
          Select <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="container dashboard-container fm-customer">
      <CustomerHome user={user} categories={categories} location={customerLocation} book={openBookingModal}
        change={()=>window.dispatchEvent(new Event('customer-location'))}
        latest={activeBookings.find(b=>b.status==='ON_WAY')||activeBookings[0]||upcomingBookings.slice().sort((a,b)=>new Date(a.scheduledDate)-new Date(b.scheduledDate))[0]} recent={completedBookings.slice().sort((a,b)=>b.id-a.id)[0]} open={setDetailsBooking}
        goBookings={()=>mobileNavigate('bookings')} error={categoryError} retry={loadCategories}/>
      {/* ============ Bookings ============ */}
      <section ref={bookingsRef} className="fm-box fm-history">
        <div className="fm-line"><h2>My bookings</h2><button onClick={loadBookings}>Refresh</button></div>
        <div className="fm-filters">
          {Object.entries({all:bookings,upcoming:upcomingBookings,active:activeBookings,completed:completedBookings,cancelled:cancelledBookings}).map(([id,items])=>
          <button key={id} aria-pressed={activeTab===id} onClick={()=>setActiveTab(id)}>{id[0].toUpperCase()+id.slice(1)} · {items.length}</button>)}
        </div>
        {listError&&<p role="alert">Unable to update bookings. Try refreshing.</p>}
        {loading?<SkeletonList count={3}/>:displayedBookings.length?displayedBookings.map(b=>{
          const c=categories.find(c=>c.id===b.categoryId||c.name===b.categoryName)
          return <BookingRow key={b.id} b={b} open={setDetailsBooking} again={c?()=>openBookingModal('scheduled',c.id):null}/>
        }):!listError&&<div className="fm-empty"><Briefcase size={23}/>No {activeTab==='all'?'':activeTab} bookings yet<button className="btn btn-primary" onClick={()=>openBookingModal()}><Plus size={16}/>Book a service</button></div>}
      </section>

      {/* ============ Mobile bottom nav ============ */}
      <MobileNav
        items={[
          { id: 'home', label: 'Home', icon: MOBILE_NAV_ICONS.Home },
          { id: 'book', label: 'Book', icon: MOBILE_NAV_ICONS.PlusCircle },
          { id: 'bookings', label: 'Bookings', icon: MOBILE_NAV_ICONS.CalendarDays }
        ]}
        active={mobileNav}
        onNavigate={mobileNavigate}
      />

      {/* ============ Booking modal (stepper journey) ============ */}
      <Modal
        open={showModal}
        onClose={() => {if(savingBooking||bookingSuccess)return;opening.current++;closeLiveStream();setShowModal(false)}}
        title={bookingType === 'emergency' ? 'Urgent help' : categories.find(c=>String(c.id)===selectedCategory)?.name||'Book a service'}
        subtitle={bookingType === 'emergency'
          ? 'We will find the nearest available partner for you instantly.'
          : 'Find nearby professionals and choose who you want.'}
        size="lg"
      >
        {/* Booking type toggle */}
        <div className="grid grid-2" style={{ marginBottom: '1.25rem' }}>
          <button
            type="button"
            className={`btn ${bookingType === 'scheduled' ? 'btn-primary' : 'btn-secondary'}`}
            disabled={!!bookingSuccess||savingBooking||searching} onClick={() => { openBookingModal('scheduled',selectedCategory); }}
          >
            <CalendarDays size={16} /> Scheduled
          </button>
          <button
            type="button"
            className={`btn ${bookingType === 'emergency' ? 'btn-danger' : 'btn-secondary'}`}
            disabled={!!bookingSuccess||savingBooking||searching} onClick={() => { openBookingModal('emergency',selectedCategory); }}
          >
            <Siren size={16} /> Emergency
          </button>
        </div>

        {bookingType === 'scheduled' && <Stepper steps={BOOKING_STEPS} current={bookingStep} />}

        {bookingError && <div className="alert alert-danger">{bookingError}</div>}
        {bookingSuccess && <div className="alert alert-success">{bookingSuccess}</div>}

        {bookingSuccess?null:preparing?<SkeletonList count={2}/>:searching ? (
          <div className="searching-panel">
            <div className="searching-radar">
              <span className="spinner" style={{ width: '1.6rem', height: '1.6rem', borderWidth: '3px' }} />
            </div>
            <div>
              <p style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                {bookingType === 'emergency' ? 'Finding the nearest available partner...' : 'Finding nearby professionals...'}
              </p>
              <p className="text-secondary" style={{ fontSize: '0.8rem' }}>
                Looking for the closest active partners in your area
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* STEP 0 — Service */}
            {bookingStep === 0 && (
              <div>
                <div className="form-label">Choose a service</div>
                <div className="fm-grid fm-choices">
                  {categories.map(c=><button key={c.id} className="fm-tile fm-pick" onClick={()=>{setBookingError('');setSelectedCategory(String(c.id));setBookingStep(1)}}><Artwork name={c.name}/>{c.name}</button>)}
                </div>
                {!categories.length&&<button className="btn btn-secondary" onClick={loadCategories}>Reload services</button>}
              </div>
            )}

            {/* STEP 1 - Location */}
            {bookingStep === 1 && (
              <div>
                <div className="form-group">
                  <label className="form-label">Where should the professional come?</label>
                  {addresses.length === 0 && !hasCoordinates(confirmedLocation) ? (
                    <div className="empty-state" style={{ padding: '1.25rem' }}>
                      <div className="empty-icon"><MapPin size={20} /></div>
                      <h4>No saved addresses yet</h4>
                      <p>Add your address so we can match professionals near you.</p>
                    </div>
                  ) : (
                    <div className="address-card-list">
                      {addresses.map((addr) => {
                        const isSelected = String(selectedAddress) === String(addr.id)
                        const located = hasCoordinates(addr)
                        return (
                          <div
                            key={addr.id}
                            className={`address-card ${isSelected ? 'address-card-selected' : ''}`}
                            role="button"
                            tabIndex={0}
                            aria-pressed={isSelected}
                            onClick={() => selectAddress(addr)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectAddress(addr) }
                            }}
                          >
                            <span className={`address-radio ${isSelected ? 'address-radio-on' : ''}`} aria-hidden="true">
                              {isSelected && <span className="address-radio-dot" />}
                            </span>
                            <div className="address-card-body">
                              <div className="address-card-title">
                                <MapPin size={14} />
                                <span>{addressLabel(addr) || 'Saved address'}</span>
                                {addr.isDefault && <span className="address-default-tag">Default</span>}
                              </div>
                              <div className="address-card-text">{addressDetails(addr)}</div>
                              {located ? (
                                <div className="address-card-ok">
                                  <CheckCircle2 size={13} /> Location confirmed
                                  <button
                                    type="button"
                                    className="address-fix-btn"
                                    onClick={(e) => { e.stopPropagation(); setAddressMapTarget(addr) }}
                                  >
                                    <Pencil size={12} /> Change on map
                                  </button>
                                </div>
                              ) : (
                                <div className="address-card-warning">
                                  <AlertTriangle size={13} /> No map location saved
                                  <button
                                    type="button"
                                    className="address-fix-btn"
                                    onClick={(e) => { e.stopPropagation(); setAddressMapTarget(addr) }}
                                  >
                                    <Locate size={12} /> Set on map
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        )
                      })}
                      {hasCoordinates(confirmedLocation) && !addresses.some((a) => String(a.id) === String(selectedAddress)) && (
                        <div className="address-card address-card-selected">
                          <span className="address-radio address-radio-on" aria-hidden="true">
                            <span className="address-radio-dot" />
                          </span>
                          <div className="address-card-body">
                            <div className="address-card-title">
                              <Locate size={14} />
                              <span>{confirmedLocation.name || 'Current location'}</span>
                              <span className="address-default-tag">Selected</span>
                            </div>
                            {confirmedLocation.formattedAddress && (
                              <div className="address-card-text">{confirmedLocation.formattedAddress}</div>
                            )}
                            <div className="address-card-ok">
                              <CheckCircle2 size={13} /> Location confirmed — saved when you continue
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="address-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setShowAddressManager(true)}
                    >
                      <MapPin size={14} /> Manage saved addresses
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setBookingLocationModalOpen(true)}
                    >
                      <Locate size={14} /> Use my current location
                    </button>
                  </div>

                  {showAddressForm && (
                    <div className="card" style={{ marginTop: '0.75rem', padding: '1rem' }}>
                      <div className="form-group">
                        <label className="form-label">Building Name / No</label>
                        <input className="form-input" placeholder="e.g. Sai Prithi Cyber Arcade, Flat 4B" value={addressForm.buildingName} onChange={(e) => setAddressForm({ ...addressForm, buildingName: e.target.value })} />
                      </div>
                      <div className="form-row">
                        <div className="form-group half-width">
                          <label className="form-label">Street</label>
                          <input className="form-input" value={addressForm.street} onChange={(e) => setAddressForm({ ...addressForm, street: e.target.value })} required />
                        </div>
                        <div className="form-group half-width">
                          <label className="form-label">City</label>
                          <input className="form-input" value={addressForm.city} onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })} required />
                        </div>
                      </div>
                      <div className="form-row">
                        <div className="form-group half-width">
                          <label className="form-label">State</label>
                          <input className="form-input" value={addressForm.state} onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })} required />
                        </div>
                        <div className="form-group half-width">
                          <label className="form-label">ZIP / PIN Code</label>
                          <input className="form-input" value={addressForm.zipCode} onChange={(e) => setAddressForm({ ...addressForm, zipCode: e.target.value })} required />
                        </div>
                      </div>
                      <div className="address-coords-status">
                        {addressForm.latitude && addressForm.longitude ? (
                          <><CheckCircle2 size={13} /> Map location set ({Number(addressForm.latitude).toFixed(4)}, {Number(addressForm.longitude).toFixed(4)})</>
                        ) : (
                          <><AlertTriangle size={13} /> Add a map location so professionals can find you</>
                        )}
                      </div>
                      <div className="flex gap-2" style={{ marginTop: '0.5rem' }}>
                        <button type="button" className="btn btn-outline btn-sm flex-1" onClick={useMyLocationForAddress} disabled={locating}>
                          <Navigation size={14} /> {locating ? 'Getting location...' : 'Use current location'}
                        </button>
                        <button type="button" className="btn btn-outline btn-sm flex-1" onClick={() => setAddressFormMapOpen(true)}>
                          <MapPin size={14} /> Pick on map
                        </button>
                      </div>
                      <div className="form-row" style={{ marginTop: '0.75rem' }}>
                        <div className="form-group half-width">
                          <label className="form-label">Country</label>
                          <input className="form-input" value={addressForm.country} onChange={(e) => setAddressForm({ ...addressForm, country: e.target.value })} required />
                        </div>
                        <div className="form-group half-width" style={{ display: 'flex', alignItems: 'flex-end' }}>
                          <button type="button" className="btn btn-primary btn-block" onClick={handleAddAddress}>
                            Save Address
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: '0.5rem' }} onClick={() => setShowAddressForm(!showAddressForm)}>
                    <Plus size={14} /> {showAddressForm ? 'Cancel adding address' : 'Add new address'}
                  </button>
                </div>

                <div className="modal-actions">
                  <button type="button" className="btn btn-outline" onClick={goBack}><ChevronLeft size={16} /> Back</button>
                  {bookingType === 'emergency' ? (
                    <button type="button" className="btn btn-danger" onClick={handleEmergencyBooking} disabled={savingBooking}>
                      <Siren size={16} /> {savingBooking ? 'Assigning...' : 'Book Emergency Help'}
                    </button>
                  ) : (
                    <button type="button" className="btn btn-primary" disabled={confirming} onClick={goNext}>
                      Continue <ChevronRight size={16} />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* STEP 2 — Schedule (scheduled only) */}
            {bookingStep === 2 && bookingType === 'scheduled' && (
              <div>
                <div className="form-group">
                  <label className="form-label">When should your professional arrive?</label>
                  <div className="fm-filters">{['In one hour','Tomorrow, 10 am','Tomorrow, 4 pm'].map((label,i)=><button type="button" key={label} onClick={()=>{
                    const d=new Date()
                    if(i){d.setDate(d.getDate()+1);d.setHours(i===1?10:16,0)}else d.setHours(d.getHours()+1)
                    setScheduledDate(new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16))
                    setBookingError('')
                  }}>{label}</button>)}</div>
                  <input
                    type="datetime-local" className="form-input"
                    value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)}
                  />
                  <p className="form-hint">Choose a convenient slot for the service.</p>
                </div>
                <div className="form-group">
                  <label className="form-label">Describe what you need</label>
                  <textarea
                    className="form-input" rows="3"
                    value={notes} onChange={(e) => setNotes(e.target.value)}
                    placeholder="E.g., Kitchen sink is leaking and the tap needs replacing..."
                  />
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn btn-outline" onClick={goBack}><ChevronLeft size={16} /> Back</button>
                  <button type="button" className="btn btn-primary" onClick={handleFindPartners}>
                    <Search size={16} /> Find Nearby Professionals
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3 — Partners (ONLINE / OFFLINE split) */}
            {bookingStep === 3 && bookingType === 'scheduled' && (
              <div>
                <div className="section-head">
                  <div>
                    <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {foundPartners.length === 1 ? '1 professional found' : `${foundPartners.length} professionals found`}
                      {liveStreamActive && <span className="status-badge status-live">🟢 LIVE</span>}
                    </div>
                    <p className="text-secondary" style={{ fontSize: '0.8rem' }}>
                      Online professionals first{liveStreamActive ? ' · updates automatically' : ''}
                    </p>
                  </div>
                </div>

                {!searchEmpty&&<div className="fm-filters">{['Nearest','Lowest rate','Top rated'].map(label=><button key={label} aria-pressed={sort===label} onClick={()=>setSort(label)}>{label}</button>)}</div>}
                {searchEmpty ? (
                  <div className="empty-state">
                    <div className="empty-icon"><MapPin size={22} /></div>
                    <h4>No nearby professionals found</h4>
                    <p>
                      {searchEmptyMessage || 'Partners must be online, marked available, and within range of your location.'}
                    </p>
                    {lastSearchLocation && (
                      <p className="text-muted" style={{ fontSize: '0.75rem' }}>
                        Searched near {Number(lastSearchLocation.latitude).toFixed(4)}, {Number(lastSearchLocation.longitude).toFixed(4)}
                      </p>
                    )}
                    <div className="flex gap-2" style={{ justifyContent: 'center' }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => { closeLiveStream();setSearchEmpty(false); setSearchEmptyMessage(''); setBookingStep(2); }}>
                        ↺ Try a different search
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* ONLINE NOW section */}
                    {onlinePartners.length > 0 && (
                      <div className="partner-section">
                        <div className="partner-section-header">
                          <div className="partner-section-label">
                            <span className="dot dot-green" /> ONLINE NOW
                          </div>
                          <span className="partner-section-count">{onlinePartners.length}</span>
                        </div>
                        {onlinePartners.map((p) =>
                          renderPartnerCard(p, selectedPartner?.userId === p.userId, (partner) => setSelectedPartner(partner), false)
                        )}
                      </div>
                    )}

                    {/* OFFLINE section */}
                    {offlinePartners.length > 0 && (
                      <div className="partner-section">
                        <div className="partner-section-header">
                          <div className="partner-section-label">
                            <span className="dot dot-gray" /> OFFLINE
                          </div>
                          <span className="partner-section-count">{offlinePartners.length}</span>
                        </div>
                        {offlinePartners.map((p) =>
                          renderPartnerCard(p, selectedPartner?.userId === p.userId, (partner) => setSelectedPartner(partner), true)
                        )}
                      </div>
                    )}

                    <div className="flex justify-between" style={{ marginTop: '0.75rem' }}>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={goBack}><ChevronLeft size={14} /> Back</button>
                      <button
                        type="button" className="btn btn-outline btn-sm"
                        onClick={() => { closeLiveStream(); setFoundPartners([]); setSelectedPartner(null); setBookingStep(2); }}
                      >
                        ↺ Search again
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* STEP 4 — Confirm */}
            {bookingStep === 4 && bookingType === 'scheduled' && selectedPartner && (
              <div>
                <div className="card" style={{ padding: '1.1rem 1.25rem', marginBottom: '1rem', background: 'var(--surface-muted)' }}>
                  <div className="flex items-center gap-3">
                    <Avatar name={`${selectedPartner.firstName} ${selectedPartner.lastName}`} size="lg" />
                    <div className="flex-1">
                      <div style={{ fontWeight: 700 }}>{selectedPartner.firstName} {selectedPartner.lastName}</div>
                      <div className="text-secondary" style={{ fontSize: '0.8rem' }}>
                        <MapPin size={12} style={{ display: 'inline', verticalAlign: '-1px' }} /> {formatDistance(selectedPartner.distanceKm)} · ₹{selectedPartner.hourlyRate ?? 0}/hr
                      </div>
                    </div>
                    <span className="status-badge status-online"><span className="dot dot-green" /> {selectedPartner.active ? 'ONLINE' : 'OFFLINE'}</span>
                  </div>
                </div>

                <div className="grid grid-2" style={{ gap: '0.75rem', marginBottom: '0.5rem' }}>
                  {[
                    { label: 'Service', value: categories.find((c) => c.id === Number(selectedCategory))?.name || '—' },
                    { label: 'Service address', value: confirmedLocation?.formattedAddress||confirmedLocation?.name||addressLabel(addresses.find(a=>String(a.id)===selectedAddress)) },
                    { label: 'Date & Time', value: scheduledDate ? new Date(scheduledDate).toLocaleString() : '—' },
                    { label: 'Estimated Cost', value: `₹${selectedPartner.hourlyRate ?? 0}/hr` }
                  ].map((row) => (
                    <div key={row.label} className="card" style={{ padding: '0.75rem 1rem' }}>
                      <div className="stat-label">{row.label}</div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 600, marginTop: '0.2rem' }}>{row.value}</div>
                    </div>
                  ))}
                </div>

                {notes && (
                  <p className="text-secondary" style={{ fontSize: '0.85rem', marginBottom: '0.75rem' }}>
                    <strong>Notes:</strong> {notes}
                  </p>
                )}

                <div className="modal-actions">
                  <button type="button" className="btn btn-outline" onClick={() => setBookingStep(3)}><ChevronLeft size={16} /> Back</button>
                  <button type="button" className="btn btn-gradient btn-lg" onClick={() => handleCreateBooking(selectedPartner)} disabled={savingBooking}>
                    {savingBooking ? (
                      <><span className="spinner spinner-light" /> Creating Booking...</>
                    ) : (
                      <><CheckCircle2 size={17} /> Confirm & Book</>
                    )}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </Modal>

      {/* ============ Partner profile modal ============ */}
      <Modal
        open={!!profilePartner}
        onClose={closePartnerProfile}
        title="Partner Profile"
        subtitle={profileData?.serviceCategory ? `${profileData.serviceCategory} Professional` : 'Service Professional'}
      >
        {profileLoading ? (
          <div className="searching-panel">
            <div className="searching-radar">
              <span className="spinner" style={{ width: '1.4rem', height: '1.4rem', borderWidth: '3px' }} />
            </div>
            <p style={{ fontWeight: 700, color: 'var(--text-primary)' }}>Loading profile...</p>
          </div>
        ) : profileError ? (
          <div className="empty-state">
            <div className="empty-icon" style={{ background: 'var(--danger-light)', color: 'var(--danger)' }}>
              <X size={22} />
            </div>
            <h4>Unable to load partner profile</h4>
            <p>{profileError}</p>
          </div>
        ) : profileData ? (
          <div>
            <div className="flex items-center gap-3" style={{ marginBottom: '1.25rem' }}>
              <Avatar name={profileData.name || `${profileData.firstName} ${profileData.lastName}`} size="lg" />
              <div className="flex-1">
                <div style={{ fontWeight: 800, fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {profileData.name || `${profileData.firstName} ${profileData.lastName}`}
                  {profileData.kycStatus === 'APPROVED' && (
                    <BadgeCheck size={18} className="verified-badge" aria-label="KYC verified" />
                  )}
                </div>
                <div className="text-secondary" style={{ fontSize: '0.85rem' }}>
                  {profileData.serviceCategory ? `🔧 ${profileData.serviceCategory} Professional` : 'Service Professional'}
                </div>
              </div>
              <div className="text-center" style={{ textAlign: 'right' }}>
                <div className="flex items-center gap-1" style={{ justifyContent: 'flex-end' }}>
                  <RatingStars value={profileData.averageRating ?? 0} />
                  <strong>{profileData.totalReviews > 0 ? Number(profileData.averageRating).toFixed(1) : '—'}</strong>
                </div>
                <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                  {profileData.totalReviews > 0 ? `Based on ${profileData.totalReviews} review${profileData.totalReviews === 1 ? '' : 's'}` : 'Not rated yet'}
                </div>
              </div>
            </div>

            <div className="grid grid-2" style={{ gap: '0.6rem', marginBottom: '1rem' }}>
              {[
                { label: 'Experience', value: profileData.experienceYears != null ? `${profileData.experienceYears} Year${profileData.experienceYears === 1 ? '' : 's'}` : '—', icon: <Briefcase size={15} /> },
                { label: 'Hourly Rate', value: profileData.hourlyRate != null ? `₹${profileData.hourlyRate}/hour` : '—', icon: <Wallet size={15} /> },
                { label: 'Distance from you', value: profileData.distanceKm != null ? `${profileData.distanceKm} km` : '—', icon: <MapPin size={15} /> },
                { label: 'Smart Service Score', value: profileData.smartServiceScore != null ? `${Number(profileData.smartServiceScore).toFixed(1)} / 5.0` : '—', icon: <Star size={15} /> }
              ].map((row) => (
                <div key={row.label} className="card" style={{ padding: '0.7rem 0.9rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <span style={{ color: 'var(--primary)' }}>{row.icon}</span>
                  <div style={{ minWidth: 0 }}>
                    <div className="stat-label">{row.label}</div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{row.value}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-2 flex-wrap" style={{ marginBottom: '1.25rem' }}>
              {profileData.kycStatus === 'APPROVED' ? (
                <span className="status-badge status-kyc"><ShieldCheck size={12} /> KYC Verified</span>
              ) : (
                <span className="status-badge status-pending">KYC {profileData.kycStatus || 'PENDING'}</span>
              )}
              {profileData.available && profileData.active ? (
                <span className="status-badge status-online"><span className="dot dot-green" /> Currently Available</span>
              ) : (
                <span className="status-badge status-offline"><span className="dot dot-gray" /> Not Available</span>
              )}
            </div>

            {(profileData.skills?.length > 0) && (
              <div style={{ marginBottom: '1.25rem' }}>
                <div className="form-label">Skills</div>
                <div className="flex gap-2 flex-wrap">
                  {profileData.skills.map((s) => (
                    <span key={s} className="status-badge" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>{s}</span>
                  ))}
                </div>
              </div>
            )}

            <div className="divider" />

            <div className="section-head">
              <div>
                <div className="section-title">Reviews</div>
                <p className="text-secondary" style={{ fontSize: '0.8rem' }}>
                  {profileData.totalReviews > 0 ? `Average ${Number(profileData.averageRating).toFixed(1)} across ${profileData.totalReviews} reviews` : 'No reviews yet'}
                </p>
              </div>
            </div>

            {profileData.reviews?.length > 0 && (
              <div style={{ marginBottom: '1.25rem' }}>
                <RatingDistribution
                  counts={[5, 4, 3, 2, 1].map((stars) => ({
                    stars,
                    count: profileData.reviews.filter((r) => r.rating === stars).length
                  }))}
                  total={profileData.reviews.length}
                />
              </div>
            )}

            {profileData.reviews?.length === 0 ? (
              <div className="empty-state" style={{ padding: '1.5rem' }}>
                <p>No reviews yet — this professional hasn't been reviewed after a completed booking.</p>
              </div>
            ) : (
              <>
                {(showAllReviews ? profileData.reviews : profileData.reviews.slice(0, 3)).map((r) => (
                  <div key={r.id} className="card" style={{ padding: '0.85rem 1rem', marginBottom: '0.6rem' }}>
                    <div className="flex justify-between items-center">
                      <RatingStars value={r.rating} size={14} />
                      <span className="text-muted" style={{ fontSize: '0.72rem' }}>{r.customerName || 'Customer'}</span>
                    </div>
                    {r.comment && <p style={{ fontSize: '0.85rem', marginTop: '0.35rem', color: 'var(--text-primary)' }}>"{r.comment}"</p>}
                  </div>
                ))}
                {profileData.reviews.length > 3 && (
                  <button type="button" className="btn btn-outline btn-sm btn-block" onClick={() => setShowAllReviews(!showAllReviews)}>
                    {showAllReviews ? 'Show fewer reviews' : `View All Reviews (${profileData.reviews.length})`}
                  </button>
                )}
              </>
            )}
          </div>
        ) : null}
      </Modal>

      {/* ============ Booking Tracking Modal ============ */}
      {detailsBooking && (
        <BookingTracking
          booking={detailsBooking}
          onClose={() => setDetailsBooking(null)}
          onStatusUpdate={(updated) => {
            bookingRequest.current++;setDetailsBooking(updated)
            setBookings(prev => prev.map(b => b.id === updated.id ? updated : b))
          }}
        />
      )}

      {/* ============ Map picker for a saved address that has no coordinates ============ */}
      <MapSelector
        open={!!addressMapTarget}
        onClose={() => setAddressMapTarget(null)}
        onSelect={(loc) => handleSaveAddressCoordinates(addressMapTarget, loc)}
      />

      {/* ============ Map picker for the new-address form ============ */}
      <MapSelector
        open={addressFormMapOpen}
        onClose={() => setAddressFormMapOpen(false)}
        onSelect={(loc) => {
          setAddressForm((prev) => ({
            ...prev,
            buildingName: prev.buildingName || loc.name || '',
            street: prev.street || loc.street || loc.name || '',
            city: prev.city || loc.city || '',
            state: prev.state || loc.state || '',
            zipCode: prev.zipCode || loc.zipCode || '',
            country: prev.country || loc.country || 'India',
            latitude: String(loc.latitude),
            longitude: String(loc.longitude)
          }));
          setAddressFormMapOpen(false);
        }}
      />

      {/* ============ Location Modal (for booking flow Change Location) ============ */}
      <LocationModal
        open={bookingLocationModalOpen}
        onClose={() => setBookingLocationModalOpen(false)}
        onSelect={(loc) => {
          setBookingLocationModalOpen(false)
          if(!loc){setSelectedAddress('');window.dispatchEvent(new Event('fixmate-location-cleared'))}
          if (loc) {
            setCustomerLocation(loc)
            saveStoredLocation(loc)
            window.dispatchEvent(new CustomEvent('fixmate-location-changed', { detail: loc }))
            applyBookingLocation(loc)
          }
        }}
        currentLocation={customerLocation}
        addresses={addresses}
        onAddressDeleted={handleAddressDeleted}
      />

      {/* ============ Saved Addresses Modal ============ */}
      {showAddressManager && (
        <SavedAddressesModal 
          addresses={addresses}
          selectedAddressId={selectedAddress}
                            onSelect={(addr) => selectAddress(addr)}
          onClose={() => setShowAddressManager(false)}
          onAddNew={() => setShowAddressForm(true)}
          onAddressDeleted={handleAddressDeleted}
          onAddressUpdated={handleAddressUpdated}
        />
      )}
    </div>
  )
}
