import '@testing-library/jest-dom'

// jsdom doesn't implement scrolling; pages that scroll to a #section call it.
window.scrollTo = () => {}
