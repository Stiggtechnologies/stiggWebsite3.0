import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, ChevronDown } from 'lucide-react';

export const Header: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isServicesOpen, setIsServicesOpen] = useState(false);
  const location = useLocation();

  const services = [
    { id: 'security-guards', name: 'Security Guard Services', path: '/services/security-guards' },
    { id: 'surveillance', name: 'Surveillance & Alarm Systems', path: '/services/surveillance' },
    { id: 'virtual-guard', name: 'Virtual Security Guard', path: '/services/virtual-guard' },
    { id: 'it-support', name: 'Business IT Support', path: '/services/it-support' },
    { id: 'secure-transport', name: 'Secure Transport (High-Value Goods)', path: '/services/secure-transport-high-value-goods' }
  ];

  const isActive = (path: string) => location.pathname === path;
  const linkClass = (path: string) =>
    `text-sm font-medium text-stigg-ink hover:text-stigg-red transition-colors ${
      isActive(path) ? 'text-stigg-red' : ''
    }`;

  return (
    <header className="bg-white sticky top-0 z-50 border-b border-black/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-[72px] gap-4">
          <Link to="/" className="flex items-center shrink-0" aria-label="Stigg Security home">
            <img
              src="/stigg-wordmark.png"
              alt="Stigg"
              className="h-9 w-auto"
            />
          </Link>

          <nav className="hidden md:flex items-center gap-7">
            <Link to="/" className={linkClass('/')}>Home</Link>
            <Link to="/about" className={linkClass('/about')}>About</Link>

            <div className="relative">
              <button
                onClick={() => setIsServicesOpen(!isServicesOpen)}
                className="flex items-center text-sm font-medium text-stigg-ink hover:text-stigg-red transition-colors"
              >
                Services
                <ChevronDown className="ml-1 h-4 w-4" />
              </button>
              {isServicesOpen && (
                <div className="absolute top-full left-0 mt-3 w-72 bg-white rounded-lg border border-black/10 shadow-sm">
                  <div className="py-2">
                    {services.map((service) => (
                      <Link
                        key={service.id}
                        to={service.path}
                        className="block px-4 py-2 text-sm text-stigg-ink hover:bg-stigg-bg-subtle hover:text-stigg-red transition-colors"
                        onClick={() => setIsServicesOpen(false)}
                      >
                        {service.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <a href="https://cyber.stigg.ca" className="text-sm font-medium text-stigg-ink hover:text-stigg-red transition-colors">
              Cyber
            </a>
            <Link to="/blog" className={linkClass('/blog')}>Blog</Link>
            <Link to="/contact" className={linkClass('/contact')}>Contact</Link>
            <Link to="/quote" className="btn">Get a quote</Link>
          </nav>

          <div className="flex items-center gap-2 md:hidden">
            <Link to="/quote" className="btn px-3 py-2">Get a quote</Link>
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-2 text-stigg-ink hover:text-stigg-red transition-colors"
              aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {isMenuOpen && (
          <div className="md:hidden py-4 border-t border-black/10">
            <nav className="flex flex-col gap-4">
              <Link to="/" className={linkClass('/')} onClick={() => setIsMenuOpen(false)}>Home</Link>
              <Link to="/about" className={linkClass('/about')} onClick={() => setIsMenuOpen(false)}>About</Link>
              <div className="space-y-2">
                <div className="text-sm font-medium text-stigg-navy">Services</div>
                <div className="pl-3 space-y-2">
                  {services.map((service) => (
                    <Link
                      key={service.id}
                      to={service.path}
                      className="block text-sm text-text-secondary hover:text-stigg-red transition-colors"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      {service.name}
                    </Link>
                  ))}
                </div>
              </div>
              <a href="https://cyber.stigg.ca" className="text-sm font-medium text-stigg-ink" onClick={() => setIsMenuOpen(false)}>Cyber</a>
              <Link to="/blog" className={linkClass('/blog')} onClick={() => setIsMenuOpen(false)}>Blog</Link>
              <Link to="/contact" className={linkClass('/contact')} onClick={() => setIsMenuOpen(false)}>Contact</Link>
            </nav>
          </div>
        )}
      </div>
    </header>
  );
};
