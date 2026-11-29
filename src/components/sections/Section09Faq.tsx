import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { FAQ_ITEMS } from '../../data/editorialData';
import {
  ClipTextLines,
  EDITORIAL_EASE,
  EditorialRule,
} from '../motion/EditorialMotion';

export const Section09Faq: React.FC = () => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const reduceMotion = useReducedMotion() ?? false;

  return (
    <section
      id="faq"
      className="relative bg-[#F7F5F0] text-[#292723] border-t border-[#E7E3DC] py-20 sm:py-28 lg:py-32"
    >
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-4 lg:sticky lg:top-24">
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-8% 0px' }}
              transition={{ duration: 0.6, ease: EDITORIAL_EASE }}
              className="text-[11.5px] font-medium tracking-[0.16em] uppercase text-[#77736C] mb-3"
            >
              08 / QUESTIONS &amp; ANSWERS
            </motion.div>

            <ClipTextLines
              lines={['Frequently', 'asked questions.']}
              className="font-serif-editorial font-semibold text-[#292723] leading-[1.03] tracking-[-0.025em]"
              style={{ fontSize: 'clamp(36px, 3.8vw, 54px)' }}
            />

            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-8% 0px' }}
              transition={{ duration: 0.72, delay: 0.14, ease: EDITORIAL_EASE }}
              className="mt-4 text-[14.5px] leading-[1.68] text-[#77736C]"
            >
              Clear answers about what works locally in your browser today, how
              offline storage behaves, and what Folio Room intentionally avoids.
            </motion.p>
            <EditorialRule className="mt-6" />
          </div>

          <div className="lg:col-span-8 divide-y divide-[#E7E3DC] border-y border-[#E7E3DC]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="w-full py-6 flex items-center justify-between gap-6 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F5F0]"
                  >
                    <span className="font-serif-editorial font-medium text-[24px] sm:text-[27px] leading-[1.2] text-[#292723] group-hover:text-[#77736C] transition-colors">
                      {item.q}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`w-7 h-7 border flex items-center justify-center shrink-0 transition-colors duration-300 ${
                        isOpen
                          ? 'border-[#292723] bg-[#292723] text-[#FFFFFF]'
                          : 'border-[#E7E3DC] bg-[#FFFFFF] text-[#292723] group-hover:border-[#292723]/50'
                      }`}
                    >
                      <span className="relative w-3 h-3 flex items-center justify-center">
                        <span className="absolute w-3 h-[1.4px] bg-current" />
                        <motion.span
                          animate={{
                            rotate: isOpen ? 90 : 0,
                            opacity: isOpen ? 0 : 1,
                          }}
                          transition={{
                            duration: reduceMotion ? 0 : 0.28,
                            ease: EDITORIAL_EASE,
                          }}
                          className="absolute h-3 w-[1.4px] bg-current"
                        />
                      </span>
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={
                          reduceMotion
                            ? false
                            : { height: 0, opacity: 0 }
                        }
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={
                          reduceMotion
                            ? undefined
                            : { height: 0, opacity: 0 }
                        }
                        transition={{
                          height: {
                            duration: reduceMotion ? 0 : 0.38,
                            ease: EDITORIAL_EASE,
                          },
                          opacity: {
                            duration: reduceMotion ? 0 : 0.28,
                            ease: EDITORIAL_EASE,
                          },
                        }}
                        className="overflow-hidden"
                      >
                        <div className="pb-6 pr-10 text-[15px] leading-[1.7] text-[#77736C]">
                          {item.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
