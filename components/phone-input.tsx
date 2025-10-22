"use client"

import { useEffect, useRef, useState } from "react"
import { Phone } from "lucide-react"

interface PhoneInputProps {
  value: string
  onChange: (fullNumber: string, countryCode: string, localNumber: string, isValid: boolean) => void
  onValidationChange?: (isValid: boolean) => void
}

export function PhoneInput({ value, onChange, onValidationChange }: PhoneInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const itiRef = useRef<any>(null)
  const [errorMsg, setErrorMsg] = useState<string>("")
  const [isLoaded, setIsLoaded] = useState(false)

  useEffect(() => {
    // Load intl-tel-input CSS
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.8/css/intlTelInput.css"
    document.head.appendChild(link)

    // Load intl-tel-input JS
    const script = document.createElement("script")
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.8/js/intlTelInput.min.js"
    script.async = true
    script.onload = () => {
      if (inputRef.current && (window as any).intlTelInput) {
        itiRef.current = (window as any).intlTelInput(inputRef.current, {
          separateDialCode: true,
          utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.8/js/utils.js",
          preferredCountries: ["us", "br", "gb", "pt", "au", "ca"],
          autoPlaceholder: "polite",
          formatOnDisplay: true,
          initialCountry: "br",
        })
        setIsLoaded(true)
      }
    }
    document.head.appendChild(script)

    return () => {
      if (itiRef.current) {
        itiRef.current.destroy()
      }
      document.head.removeChild(link)
      document.head.removeChild(script)
    }
  }, [])

  const validateAndUpdate = () => {
    if (!itiRef.current) return

    const isValid = itiRef.current.isValidNumber()

    if (!isValid) {
      setErrorMsg("Número inválido. Por favor, verifique.")
      onValidationChange?.(false)
      return
    }

    const fullNumber = itiRef.current.getNumber() // ex: +5511912345678
    const countryCode = "+" + itiRef.current.getSelectedCountryData().dialCode // ex: +55
    const localNumber = fullNumber.replace(countryCode, "") // ex: 11912345678

    setErrorMsg("")
    localStorage.setItem("telefoneFormatado", fullNumber)

    onChange(fullNumber, countryCode, localNumber, true)
    onValidationChange?.(true)
  }

  return (
    <div className="relative w-full">
      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 z-10" size={18} />
      <input
        ref={inputRef}
        type="tel"
        placeholder="Phone number"
        className="w-full p-3 pl-10 bg-gray-800/50 border border-gray-700 rounded-lg text-white text-base focus:outline-none focus:ring-2 focus:ring-pink-500"
        onBlur={validateAndUpdate}
        onChange={(e) => {
          // Clear error on change
          if (errorMsg) setErrorMsg("")
        }}
      />
      {errorMsg && <p className="text-red-400 text-sm mt-1 animate-fade-in">{errorMsg}</p>}
    </div>
  )
}
