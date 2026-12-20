import { provideUiMessages } from '@openpost/ui/messages';
import { m } from '@openpost/web/lib/paraglide/messages.js';

// Copied from apps/web/src/routes/+layout.svelte: shared UI controls read their labels from this context.
export function provideAdminUiMessages() {
	provideUiMessages({
		editor_add_mention: m.editor_add_mention,
		editor_search_characters: m.editor_search_characters,
		editor_permission_required: m.editor_permission_required,
		editor_rate_limited: m.editor_rate_limited,
		editor_mention_limit: m.editor_mention_limit,
		editor_mention_account_required: m.editor_mention_account_required,

		editor_mentions: m.common_mentions,
		editor_searching: m.editor_searching,
		editor_no_matches: m.account_picker_no_matches,
		editor_lookup_failed: m.editor_lookup_failed,
		editor_retry: m.common_retry,

		calendar_next: m.calendar_next,
		calendar_previous: m.calendar_previous,
		calendar_label: m.common_calendar,
		common_close: m.common_close,
		common_toggle_sidebar: m.common_toggle_sidebar,
		common_mobile_sidebar_description: m.common_mobile_sidebar_description,
		common_sidebar: m.common_sidebar,
		chart_keyboard_help: m.chart_keyboard_help,
		chart_category: m.common_category,
		chart_series: m.chart_series,
		chart_spotlight: (label) => m.chart_spotlight({ label }),
		chart_slices: m.chart_slices,
		chart_value: m.common_value,
		chart_share: m.chart_share,
		chart_slice_keyboard_help: m.chart_slice_keyboard_help,
		chart_axis: m.chart_axis,
		chart_axis_keyboard_help: m.chart_axis_keyboard_help,
		chart_less: m.chart_less,
		chart_more: m.chart_more,
		chart_none: m.chart_none,
		chart_levels: m.chart_levels,
		chart_up_to: (value) => m.chart_up_to({ value }),
		chart_more_than: (value) => m.chart_more_than({ value }),
		chart_square_keyboard_help: m.chart_square_keyboard_help,
		// The shared color picker moved to @openpost/ui; keep its copy localized
		// with the translations the app already ships.
		color_picker_pick_from_screen: m.image_editor_pick_color,
		color_picker_brand_colors: m.image_editor_brand_colors,
		color_picker_document_colors: m.image_editor_document_colors,
		color_picker_recent_colors: m.image_editor_recent_colors,
		color_picker_hex_color: m.image_editor_hex_color,
		color_picker_hex_invalid: m.color_picker_hex_invalid,
		color_picker_hue: m.common_hue,
		color_picker_saturation: m.common_saturation,
		color_picker_lightness: m.image_editor_lightness,
		color_picker_opacity: m.common_opacity
	});
}
