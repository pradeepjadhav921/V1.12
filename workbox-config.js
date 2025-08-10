module.exports = {
	globDirectory: 'src/',
	globPatterns: [
		'**/*.{css,js,jsx,ts,svg}'
	],
	swDest: 'src/sw.js',
	ignoreURLParametersMatching: [
		/^utm_/,
		/^fbclid$/,
		/^hi/
	]
};